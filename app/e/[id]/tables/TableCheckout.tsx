'use client'

import { useCheckoutAccount, prepareAccountCheckout } from '@/lib/checkout-account'

import { balanceTermsList, balanceDeadline, balanceMoney, formatBalanceDate, normalizeInstagram, sameBalanceTerms, validateBalanceCheckout, type BalanceTerms } from '@/lib/table-balance'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { sanitizeName, validateEmail } from '@/lib/validation'
import { normalizePhoneNumber, phoneErrorMessage, DEFAULT_PHONE_COUNTRY } from '@/lib/phone'
import type { TablePackage } from '@/lib/types'
import { computeServiceFeeMinor, formatMinor, pricingFromBreakdown } from '@/lib/checkout-pricing'
import { ACKNOWLEDGEMENT_REQUIRED_MESSAGE, acknowledgementMetadata, checkoutAcknowledgement } from '@/lib/checkout-acknowledgement'

import { Button } from 'tikkitte-ui'
import styles from './booking.module.css'

const FUNCTIONS_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1`

type Props = {
  packageDetails: ReactNode
  terms?: BalanceTerms | null
  eventId: string
  eventSlug: string
  table: TablePackage
  onUnavailable: () => void
  onLoadingChange: (loading: boolean) => void
  depositCountsTowardMinSpend: boolean
  serviceFeeBps: number
}

export default function TableCheckout({ packageDetails, terms, eventId, eventSlug, table, depositCountsTowardMinSpend, serviceFeeBps, onUnavailable, onLoadingChange }: Props) {
  const id = useId()
  const [nickname, setNickname] = useState('')
  const [instagram, setInstagram] = useState('')
  const [name, setName] = useState('')
  const buyer = useCheckoutAccount()
  useEffect(() => {
    if (!buyer.account) return
    setEmail(buyer.account.email)
    setName(buyer.account.name || buyer.account.suggestedName)
    const savedPhone = normalizePhoneNumber(buyer.account.phone)
    if (savedPhone) setPhone(savedPhone)
  }, [buyer.account])
  const nameReadOnly = buyer.accountMode && !!buyer.account?.name
  const useAnotherEmail = () => {
    buyer.useGuest()
    setEmail('')
    setName('')
  }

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
  const setAgreement = (checked: boolean) => {
    setAcknowledged(checked)
    if (checked && acknowledgementMissing) { setAcknowledgementMissing(false); setError(null) }
  }

  const checkout = async () => {
    if (inFlight.current || !buyer.ready || buyer.error) return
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
      let accessToken: string
      if (buyer.accountMode && buyer.account) {
        accessToken = await prepareAccountCheckout(buyer.account, cleanName, acknowledgement ? acknowledgementMetadata(acknowledgement) : null, cleanPhone)
      } else {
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
        accessToken = refreshed.session.access_token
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

  return (
    <div className={styles.panel}>
      {packageDetails}
      <section className={styles.details} aria-labelledby={`${id}-details`}>
        <h3 id={`${id}-details`}>Your details</h3>
        <fieldset disabled={loading} className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor={`${id}-name`}>Full name <span className="text-red-600" aria-hidden="true">*</span></label>
            <input id={`${id}-name`} required className={styles.input} value={name} readOnly={nameReadOnly} onChange={event => setName(event.target.value)} placeholder="Full name" autoComplete="name" />
          </div>
          <div className={styles.field}>
            <label htmlFor={`${id}-email`}>Email address <span className="text-red-600" aria-hidden="true">*</span></label>
            <input id={`${id}-email`} required className={styles.input} value={email} readOnly={buyer.accountMode} onChange={event => setEmail(event.target.value)} placeholder="Email address" type="email" autoComplete="email" />
          </div>
          {buyer.accountMode && <p>Buying as {buyer.account?.email}.{' '}<button type="button" onClick={useAnotherEmail} className="font-semibold text-[#2565D0] underline">Use another email</button></p>}
          <div className={styles.field}>
            <label htmlFor={`${id}-phone`}>Phone number <span className="text-red-600" aria-hidden="true">*</span></label>
            <input id={`${id}-phone`} required className={styles.input} value={phone} onChange={event => setPhone(event.target.value)} placeholder="Phone number (or +country code)" type="tel" autoComplete="tel" maxLength={32} />
          </div>
          {terms && <>
            <div className={styles.field}>
              <div className={styles.instagramLabel}><label htmlFor={`${id}-instagram`}>Instagram</label><span id={`${id}-instagram-hint`} className={styles.pill}>Highly recommended</span></div>
              <input id={`${id}-instagram`} aria-describedby={`${id}-instagram-hint`} className={styles.input} value={instagram} onChange={event => setInstagram(event.target.value)} placeholder="@yourhandle" maxLength={200} />
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-nickname`}>Table nickname <span className="text-red-600" aria-hidden="true">*</span></label>
              <input id={`${id}-nickname`} required className={styles.input} value={nickname} onChange={event => setNickname(event.target.value)} placeholder="e.g. Kofi’s 30th" maxLength={40} />
            </div>
          </>}
        </fieldset>
      </section>
      <div className={styles.checkout}>
        {(acknowledgement || terms) ? (
          // The whole box toggles the checkbox. Clicks on the input or its labels
          // already toggle it natively, so they're skipped here.
          <div className={`${styles.agreement} ${acknowledgementMissing && !acknowledged ? styles.agreementMissing : ''}`}
            onClick={event => {
              if (loading || (event.target as HTMLElement).closest('input, label')) return
              setAgreement(!acknowledged)
            }}>
            <label htmlFor={`${id}-agree`} className={styles.checkTarget}>
              <input id={`${id}-agree`} type="checkbox" required checked={acknowledged} disabled={loading}
                aria-describedby={`${id}-terms`} aria-invalid={acknowledgementMissing && !acknowledged || undefined}
                onChange={event => setAgreement(event.target.checked)}
                aria-label={terms ? undefined : 'Agree before paying'} className={styles.checkbox} />
            </label>
            <div>
              {terms ? <>
                <label htmlFor={`${id}-agree`} className={styles.agreementLabel}><span className="text-red-600" aria-hidden="true">* </span> I agree to these terms</label>
                <ul id={`${id}-terms`} className={styles.bullets}>
                  {balanceTermsList(terms).map(term => <li key={term}>{term}</li>)}
                  {acknowledgement && <li className={styles.emphasis}>{acknowledgement.emphasis}</li>}
                </ul>
              </> : <label htmlFor={`${id}-agree`} id={`${id}-terms`} className="text-sm leading-relaxed text-[var(--tikkitte-ink-soft)]">{acknowledgement?.terms} <strong className={styles.emphasis}>{acknowledgement?.emphasis}</strong></label>}
            </div>
          </div>
        ) : <div />}
        <div className={styles.totals}>
          <dl>
            <div><dt>{terms ? `Deposit (${Math.round(table.deposit / table.min_spend * 100)}%)` : 'Deposit'}</dt><dd>{checkoutAmount(depositMinor)}</dd></div>
            <div><dt>{terms ? 'Processing fee' : 'Service fee'}</dt><dd>{checkoutAmount(serviceFeeMinor)}</dd></div>
            <div className={styles.total}><dt>{terms ? 'Total today' : 'Total due now'}</dt><dd>{checkoutAmount(totalMinor)}</dd></div>
          </dl>
          {terms && <p className={styles.due}>Balance to {terms.payee} due by about {formatBalanceDate(balanceDeadline(Date.now(), terms))}.</p>}
          {buyer.error && <p role="alert" className="text-sm text-red-600">{buyer.error}</p>}
          {buyer.account && buyer.guest && <p>Paying as a guest signs you out on this browser.</p>}
          <Button type="button" variant="primary" size="lg" onClick={checkout} disabled={loading || !buyer.ready || !!buyer.error} className={styles.pay}>
            {loading ? 'Starting secure payment…' : `Pay ${checkoutAmount(totalMinor)}`}
          </Button>
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
    </div>
  )
}
