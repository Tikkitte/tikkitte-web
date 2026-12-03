'use client'

import { balanceAcknowledgement, balanceDeadline, balanceMoney, formatBalanceDate, normalizeInstagram, sameBalanceTerms, validateBalanceCheckout, type BalanceTerms } from '@/lib/table-balance'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { sanitizeName, validateEmail } from '@/lib/validation'
import { normalizePhoneNumber, phoneErrorMessage, DEFAULT_PHONE_COUNTRY } from '@/lib/phone'
import type { TablePackage } from '@/lib/types'
import { computeServiceFeeMinor, formatMinor, pricingFromBreakdown } from '@/lib/checkout-pricing'
import { ACKNOWLEDGEMENT_REQUIRED_MESSAGE, acknowledgementMetadata, checkoutAcknowledgement } from '@/lib/checkout-acknowledgement'

const FUNCTIONS_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1`

type Props = {
  terms?: BalanceTerms | null
  eventId: string
  eventSlug: string
  table: TablePackage
  onUnavailable: () => void
  onLoadingChange: (loading: boolean) => void
  depositCountsTowardMinSpend: boolean
  serviceFeeBps: number
}

export default function TableCheckout({ terms, eventId, eventSlug, table, depositCountsTowardMinSpend, serviceFeeBps, onUnavailable, onLoadingChange }: Props) {
  const [nickname, setNickname] = useState('')
  const [instagram, setInstagram] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const acknowledgement = checkoutAcknowledgement(eventId)
  const [acknowledged, setAcknowledged] = useState(false)
  const [acknowledgementMissing, setAcknowledgementMissing] = useState(false)
  const depositMinor = Math.round(Number(table.deposit) * 100)
  const serviceFeeMinor = computeServiceFeeMinor(depositMinor, serviceFeeBps)
  const totalMinor = depositMinor + serviceFeeMinor
  const checkoutAmount = terms ? balanceMoney : formatMinor

  const checkout = async () => {
    if (inFlight.current) return
    setError(null)
    const validEmail = validateEmail(email)
    const cleanName = sanitizeName(name)
    const cleanPhone = normalizePhoneNumber(phone)
    if (!cleanName) return setError('Please enter your name.')
    if (!validEmail) return setError('Please enter a valid email address.')
    if (!cleanPhone) return setError(phoneErrorMessage(phone, DEFAULT_PHONE_COUNTRY))
    if (terms) {
      if (!acknowledged) setAcknowledgementMissing(true)
      const invalid = validateBalanceCheckout({ table_nickname: nickname, accept_terms: acknowledged, instagram })
      if (invalid) return setError(invalid.message)
    }
    if ((acknowledgement || terms) && !acknowledged) {
      setAcknowledgementMissing(true)
      return setError(ACKNOWLEDGEMENT_REQUIRED_MESSAGE)
    }

    inFlight.current = true
    setLoading(true)
    onLoadingChange(true)
    try {
      const supabase = createClient()
      const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously()
      if (anonError || !anonData.session || !anonData.user) {
        setError(anonError?.message || 'Unable to start checkout. Please try again.')
        return
      }

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { email: validEmail, name: cleanName, phone_number: cleanPhone, is_guest: true, ...acknowledgementMetadata(acknowledgement) },
      })
      if (metadataError) {
        setError('Unable to save your checkout details. Please try again.')
        return
      }
      const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession()
      if (refreshError || !refreshed.session) {
        setError('Your checkout session expired. Please try again.')
        return
      }
      const accessToken = refreshed.session.access_token
      const { error: profileError } = await supabase.from('user_profile').upsert({
        id: anonData.user.id,
        email: validEmail,
        name: cleanName,
        phone_number: cleanPhone,
      })
      if (profileError) {
        setError('Unable to save your checkout details. Please try again.')
        return
      }

      const quoteResponse = await fetch(`${FUNCTIONS_URL}/quote-table-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ event_id: eventId, table_package_id: table.id }),
      })
      const quote = await quoteResponse.json()
      if (!quoteResponse.ok || !quote.quote_id) {
        if (quoteResponse.status === 409) onUnavailable()
        setError(quote.message || 'Unable to price this table. Please choose it again.')
        return
      }
      // A newly issued quote can already differ from the floor plan the
      // buyer reviewed. Refresh and require another tap before charging it.
      const quotedPricing = pricingFromBreakdown(quote.breakdown)
      if (!sameBalanceTerms(quote.table?.balance_terms, terms) || !quotedPricing || quotedPricing.totalMinor !== totalMinor || quotedPricing.serviceFeeMinor !== serviceFeeMinor ||
          quote.table?.deposit_counts_toward_min_spend !== depositCountsTowardMinSpend ||
          quote.table?.table_package_id !== table.id ||
          quote.table?.table_code !== table.table_code ||
          Number(quote.table?.deposit) !== Number(table.deposit) ||
          Number(quote.table?.min_spend) !== Number(table.min_spend) ||
          Number(quote.table?.guest_capacity) !== Number(table.guest_capacity) ||
          quote.table?.tier_name !== table.tier_name ||
          JSON.stringify(quote.table?.bottles) !== JSON.stringify(table.bottles)) {
        onUnavailable()
        setError('This table’s package changed. Review the updated details and tap Pay again.')
        return
      }

      const callbackUrl = `${window.location.origin}/e/${eventSlug}/confirmation`
      const paymentResponse = await fetch(`${FUNCTIONS_URL}/make-table-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          event_id: eventId,
          table_package_id: table.id,
          quote_id: quote.quote_id,
          callback_url: callbackUrl,
          phone: cleanPhone,
          ...(terms ? { table_nickname: nickname.trim(), instagram: normalizeInstagram(instagram), accept_terms: acknowledged } : {}),
          expected_total: totalMinor / 100,
        }),
      })
      const payment = await paymentResponse.json()
      if (!paymentResponse.ok) {
        if (paymentResponse.status === 409 || payment.code === 'ERR_TABLE_UNAVAILABLE' || payment.code === 'ERR_STALE_TABLE_QUOTE' || payment.code === 'ERR_TOTAL_CHANGED') onUnavailable()
        setError(payment.message || 'Unable to start payment. Please try again.')
        return
      }

      if (!payment.authorization_url) {
        setError('Payment provider did not return a checkout link.')
        return
      }
      const paymentUrl = new URL(payment.authorization_url)
      if (paymentUrl.protocol !== 'https:' || paymentUrl.hostname !== 'checkout.paystack.com' || paymentUrl.username || paymentUrl.password) {
        setError('Unexpected payment redirect. Please try again.')
        return
      }
      window.location.href = paymentUrl.toString()
    } catch {
      setError('Unable to start payment. Check your connection and try again.')
    } finally {
      inFlight.current = false
      setLoading(false)
      onLoadingChange(false)
    }
  }

  const inputClass = 'w-full rounded-xl border border-[rgba(23,17,14,0.14)] bg-[#F6F4EF] px-4 py-3 text-sm text-[#17110E] outline-none placeholder:text-[rgba(23,17,14,0.35)] focus:border-[#1596B7]'

  return (
    <div className="mt-5 border-t border-[rgba(23,17,14,0.12)] pt-5">
      <h3 className="text-sm font-semibold text-[#17110E]">Your details</h3>
      <fieldset disabled={loading} className="mt-3 grid gap-3">
        <label className="text-xs font-semibold">Full name <span className="text-red-600">*</span><input required className={`${inputClass} mt-1`} value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" autoComplete="name" /></label>
        <label className="text-xs font-semibold">Email address <span className="text-red-600">*</span><input required className={`${inputClass} mt-1`} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" type="email" autoComplete="email" /></label>
        <label className="text-xs font-semibold">Phone number <span className="text-red-600">*</span><input required className={`${inputClass} mt-1`} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone number (or +country code)" type="tel" autoComplete="tel" maxLength={32} /></label>
        {terms && <>
          <label className="text-xs font-semibold">Instagram<input className={`${inputClass} mt-1`} value={instagram} onChange={e => setInstagram(e.target.value)} placeholder="@yourhandle" maxLength={200} /><span className="mt-1 block font-normal">Highly recommended so {terms.payee} can match your DMs to your booking.</span></label>
          <label className="text-xs font-semibold">Table nickname <span className="text-red-600">*</span><input required className={`${inputClass} mt-1`} value={nickname} onChange={e => setNickname(e.target.value)} placeholder="e.g. Kofi's 30th" maxLength={40} /></label>
        </>}
        {(acknowledgement || terms) && (
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
              acknowledgementMissing && !acknowledged
                ? 'border-[#c9503d] bg-[#c9503d]/5'
                : 'border-[rgba(23,17,14,0.14)] bg-[#F6F4EF]'
            }`}
          >
            <input
              type="checkbox"
              required={!!terms}
              checked={acknowledged}
              onChange={(event) => {
                setAcknowledged(event.target.checked)
                if (event.target.checked && acknowledgementMissing) {
                  setAcknowledgementMissing(false)
                  setError(null)
                }
              }}
              className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#1596B7]"
            />
            <span className="text-sm leading-relaxed text-[rgba(23,17,14,0.7)]">
              {terms && <span className="text-red-600">* </span>}{terms ? balanceAcknowledgement(terms) : acknowledgement?.terms}{' '}
              <span className="font-semibold text-[#17110E]">{acknowledgement?.emphasis}</span>
            </span>
          </label>
        )}
      </fieldset>
      {error && <p role="alert" className="mt-3 text-sm text-[#c9503d]">{error}</p>}
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between"><dt>{terms ? `Deposit (${Math.round(table.deposit / table.min_spend * 100)}%)` : 'Deposit'}</dt><dd>{checkoutAmount(depositMinor)}</dd></div>
        <div className="flex justify-between"><dt>{terms ? 'Processing fee' : 'Service fee'}</dt><dd>{checkoutAmount(serviceFeeMinor)}</dd></div>
        <div className="flex justify-between font-semibold"><dt>{terms ? 'Total today' : 'Total due now'}</dt><dd>{checkoutAmount(totalMinor)}</dd></div>
      </dl>
      {terms && <p className="mt-3 text-sm">Balance to {terms.payee}: {balanceMoney(terms.balance_cents)}, due by about {formatBalanceDate(balanceDeadline(Date.now(), terms))}.<br />No cash on the day.</p>}
      <button type="button" onClick={checkout} disabled={loading} className="mt-4 w-full rounded-full bg-[#1596B7] px-5 py-3.5 text-sm font-bold text-[#FDFCFA] transition-opacity hover:opacity-90 disabled:opacity-50">
        {loading ? 'Starting secure payment…' : `Pay ${checkoutAmount(totalMinor)}`}
      </button>
    </div>
  )
}
