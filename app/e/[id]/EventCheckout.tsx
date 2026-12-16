'use client'

import { useCheckoutAccount, prepareAccountCheckout } from '@/lib/checkout-account'

import { useState, useMemo, useEffect, useRef } from 'react'
import { rememberTrackingRef, resolveTrackingRef } from '@/lib/tracking-ref'
import { createClient } from '@/lib/supabase/client'
import { formatSaleDate, saleDateTime, ticketSaleStatus } from '@/lib/ticketAvailability'
import { validateEmail, sanitizeName, suggestEmailDomain } from '@/lib/validation'
import {
  DEFAULT_PHONE_COUNTRY,
  flagEmoji,
  isPhoneCountry,
  normalizePhoneNumber,
  phoneCountryDial,
  phoneCountryName,
  phoneErrorMessage,
  splitInternationalInput,
  type CountryCode,
} from '@/lib/phone'
import { PHONE_COUNTRIES } from '@/lib/phoneCountries'
import { SERVICE_FEE_BPS, formatMinor, priceOrder, pricingFromBreakdown, type OrderPricing } from '@/lib/checkout-pricing'
import { displayFeeGhs, displayTicketPrice } from '@/lib/display-price'
import { ACKNOWLEDGEMENT_REQUIRED_MESSAGE, acknowledgementMetadata, checkoutAcknowledgement } from '@/lib/checkout-acknowledgement'
import type { PromoCode, Ticket } from '@/lib/types'
import OrderSummary from './OrderSummary'
import HypeBadge, { type Hype } from './HypeBadge'

const SUPABASE_FUNCTIONS_URL = process.env.NEXT_PUBLIC_SUPABASE_URL + '/functions/v1'

type Props = {
  presaleMaxPerEmail: number
  serviceFeeBps: number | null
  trackingRef: string | null
  eventId: string
  eventSlug: string
  tickets: Ticket[]
  sellingFast: boolean
  // Buyer's country from their IP (Vercel), used as the phone picker default.
  visitorCountry: string | null
}

function promoDescription(promoCode: PromoCode) {
  return promoCode.discount_type === 'percent'
    ? `${promoCode.discount_value}% off`
    : `GH₵ ${promoCode.discount_value} off`
}

export default function EventCheckout({ trackingRef, eventId, eventSlug, tickets, serviceFeeBps, presaleMaxPerEmail, sellingFast, visitorCountry }: Props) {
  const pageRefSeenAt = useRef<number | null>(null)
  useEffect(() => {
    pageRefSeenAt.current = null
    if (trackingRef) {
      const seenAt = Date.now()
      pageRefSeenAt.current = seenAt
      rememberTrackingRef(eventId, trackingRef, seenAt)
    }
  }, [eventId, trackingRef])

  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(tickets.map((t) => [t.id, 0]))
  )
  const [email, setEmail] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null)
  // The exact address the buyer explicitly chose to keep despite a typo
  // suggestion, via the "Keep" button below. Cleared implicitly whenever
  // email no longer equals it (i.e. they edit the address again).
  const [keptEmail, setKeptEmail] = useState<string | null>(null)
  const [phone, setPhone] = useState('')
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>(
    isPhoneCountry(visitorCountry) ? visitorCountry : DEFAULT_PHONE_COUNTRY
  )
  const [name, setName] = useState('')
  const buyer = useCheckoutAccount()
  useEffect(() => {
    if (!buyer.account) return
    setEmail(buyer.account.email)
    setName(buyer.account.name || buyer.account.suggestedName)
    const savedPhone = normalizePhoneNumber(buyer.account.phone)
    if (savedPhone) {
      const split = splitInternationalInput(savedPhone, DEFAULT_PHONE_COUNTRY)
      if (split) setPhoneCountry(split.country)
      setPhone(split?.national ?? savedPhone)
    }
  }, [buyer.account])
  const nameReadOnly = buyer.accountMode && !!buyer.account?.name
  const useAnotherEmail = () => {
    buyer.useGuest()
    setEmail('')
    setName('')
    setConfirmEmail('')
    setEmailSuggestion(null)
    setKeptEmail(null)
  }

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [promoInput, setPromoInput] = useState('')
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null)
  const [promoMessage, setPromoMessage] = useState<string | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)
  // Set when the server's total differs from what was displayed, so the customer
  // re-confirms the price the server will actually charge.
  const [serverPricing, setServerPricing] = useState<OrderPricing | null>(null)
  const [priceNotice, setPriceNotice] = useState<string | null>(null)
  const [, setSaleClockTick] = useState(0)
  const acknowledgement = checkoutAcknowledgement(eventId)
  const [acknowledged, setAcknowledged] = useState(false)
  const [acknowledgementMissing, setAcknowledgementMissing] = useState(false)
  const acknowledgementRef = useRef<HTMLLabelElement>(null)

  // ticketSaleStatus() reads the wall clock fresh on every call, but nothing
  // otherwise prompts a re-render when a sale window opens or closes while
  // this page is just sitting open — so schedule one for the next boundary
  // (sale_start/sale_end across all tickets), then reschedule for the one
  // after that once it fires.
  useEffect(() => {
    const now = Date.now()
    const boundaries = tickets.flatMap((t) => {
      const times: number[] = []
      if (t.sale_start_date) times.push(saleDateTime(t.sale_start_date, t.sale_start_time).getTime())
      if (t.sale_end_date) times.push(saleDateTime(t.sale_end_date, t.sale_end_time, true).getTime())
      return times
    })
    const nextBoundary = boundaries.filter((t) => t > now).sort((a, b) => a - b)[0]
    if (nextBoundary === undefined) return

    // setTimeout delays above ~24.8 days (2^31-1 ms) overflow its 32-bit
    // internal delay and fire immediately instead — which, with no
    // dependency array here, would reschedule another immediately-firing
    // timeout on every render and spin the tab. Cap each wait well under
    // that limit and let the effect's next run (triggered by the tick
    // below) recompute the remaining time and cap again.
    const MAX_TIMEOUT_MS = 20 * 24 * 60 * 60 * 1000 // 20 days
    const delay = Math.min(nextBoundary - now + 1000, MAX_TIMEOUT_MS)

    const timeout = setTimeout(() => setSaleClockTick((n) => n + 1), delay)
    return () => clearTimeout(timeout)
  })

  const totalTickets = useMemo(() => Object.values(counts).reduce((s, n) => s + n, 0), [counts])
  const presaleTotal = tickets.reduce((sum, ticket) => sum + (ticket.presale_only ? (counts[ticket.id] ?? 0) : 0), 0)
  const clientPricing = useMemo(
    () => priceOrder(tickets.map((t) => ({ id: t.id, price: t.price, quantity: counts[t.id] ?? 0 })), appliedPromo, serviceFeeBps ?? SERVICE_FEE_BPS),
    [tickets, counts, appliedPromo, serviceFeeBps],
  )
  const pricing = serverPricing ?? clientPricing
  // Display-only: part of some ticket prices is shown as fees (lib/display-price.ts).
  // Moves money between the ticket and fee lines; the total is untouched.
  const displayFeeMinor = tickets.reduce(
    (sum, t) => sum + Math.round(displayFeeGhs(t.id, t.price) * 100) * (counts[t.id] ?? 0),
    0,
  )
  // A suggestion the buyer hasn't explicitly resolved yet (via Use/Keep
  // below) — gates the Pay button. Re-typing back to a previously-kept
  // value still counts as resolved; typing anything else doesn't.
  const unresolvedSuggestion = !buyer.accountMode && emailSuggestion && email !== keptEmail ? emailSuggestion : null

  const applyPromoCode = async () => {
    setPromoError(null)
    setPromoMessage(null)
    setAppliedPromo(null)
    setServerPricing(null)
    setPriceNotice(null)

    const normalizedCode = promoInput.trim().toUpperCase()
    if (!normalizedCode) {
      setPromoError('Enter a promo code.')
      return
    }

    const supabase = createClient()
    const { data, error } = await supabase
      .from('promo_code')
      .select('*')
      .eq('event_id', eventId)
      .eq('code', normalizedCode)
      .eq('active', true)
      .maybeSingle()

    if (error || !data) {
      setPromoError('Invalid or expired code.')
      return
    }

    const promoCode = data as PromoCode
    if (promoCode.max_uses !== null && promoCode.uses_count >= promoCode.max_uses) {
      setPromoError('This code has been used the maximum number of times.')
      return
    }

    setAppliedPromo(promoCode)
    setPromoMessage(`✓ ${promoCode.code} applied — ${promoDescription(promoCode)}`)
  }

  const increment = (ticketId: string) => {
    const ticket = tickets.find((t) => t.id === ticketId)
    if (!ticket) return
    if (!ticketSaleStatus(ticket).available) return
    if (ticket.presale_only && presaleTotal >= presaleMaxPerEmail) return
    const current = counts[ticketId] ?? 0
    if (ticket.available_quantity !== null && current >= ticket.available_quantity) return
    if (ticket.max_per_order !== null && current >= ticket.max_per_order) return
    // The per-order minimum isn't shown, so the first tap jumps straight to it.
    const next = current === 0 ? Math.max(1, ticket.min_per_order) : current + 1
    if (ticket.available_quantity !== null && next > ticket.available_quantity) return
    if (ticket.max_per_order !== null && next > ticket.max_per_order) return
    if (ticket.presale_only && presaleTotal + (next - current) > presaleMaxPerEmail) return
    setServerPricing(null)
    setPriceNotice(null)
    setCounts((prev) => ({ ...prev, [ticketId]: next }))
  }

  const decrement = (ticketId: string) => {
    const ticket = tickets.find((t) => t.id === ticketId)
    const min = Math.max(1, ticket?.min_per_order ?? 1)
    setServerPricing(null)
    setPriceNotice(null)
    setCounts((prev) => {
      const next = (prev[ticketId] ?? 0) - 1
      return { ...prev, [ticketId]: next < min ? 0 : next }
    })
  }

  const handleCheckout = async () => {
    if (loading || !buyer.ready || buyer.error) return
    setError(null)
    setPriceNotice(null)

    const validEmail = validateEmail(email)
    if (!validEmail) {
      setError('Please enter a valid email address.')
      return
    }

    const cleanName = sanitizeName(name)
    if (buyer.accountMode && !cleanName) {
      setError('Please enter your name.')
      return
    }

    // Recomputed fresh here rather than trusting emailSuggestion state: on
    // mobile, tapping Pay can fire the email field's blur (which sets that
    // state) and this submit handler in the same gesture, before the blur's
    // state update has rendered a disabled button. Compute independently so
    // that race can't slip an unresolved suggestion through.
    const liveSuggestion = suggestEmailDomain(email)
    if (!buyer.accountMode && liveSuggestion && email !== keptEmail) {
      setEmailSuggestion(liveSuggestion)
      setError('Please confirm your email address before continuing.')
      return
    }

    if (!buyer.accountMode && email.trim().toLowerCase() !== confirmEmail.trim().toLowerCase()) {
      setError('Email addresses do not match. Please re-enter to confirm.')
      return
    }

    const validPhone = normalizePhoneNumber(phone, phoneCountry)
    if (!validPhone) {
      setError(phoneErrorMessage(phone, phoneCountry))
      return
    }

    if (totalTickets === 0) {
      setError('Please select at least one ticket.')
      return
    }

    for (const ticket of tickets) {
      const quantity = counts[ticket.id] ?? 0
      if (quantity === 0) continue
      const saleStatus = ticketSaleStatus(ticket)
      if (!saleStatus.available) {
        setError(`${ticket.label} is not currently on sale.`)
        return
      }
      if (quantity < ticket.min_per_order) {
        setError(`${ticket.label} requires at least ${ticket.min_per_order} per order.`)
        return
      }
      if (ticket.max_per_order !== null && quantity > ticket.max_per_order) {
        setError(`${ticket.label} allows a maximum of ${ticket.max_per_order} per order.`)
        return
      }
      if (ticket.available_quantity !== null && quantity > ticket.available_quantity) {
        setError(`Only ${ticket.available_quantity} ${ticket.label} tickets are available.`)
        return
      }
    }

    if (acknowledgement && !acknowledged) {
      setAcknowledgementMissing(true)
      setError(ACKNOWLEDGEMENT_REQUIRED_MESSAGE)
      acknowledgementRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()

      let freshToken: string
      if (buyer.accountMode && buyer.account) {
        freshToken = await prepareAccountCheckout(buyer.account, cleanName, acknowledgement ? acknowledgementMetadata(acknowledgement) : null)
      } else {
        // 1. Anonymous auth
        if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 1: signing in anonymously...')
        const { data: anonData, error: anonErr } = await supabase.auth.signInAnonymously()
        if (anonErr || !anonData.session || !anonData.user) {
          if (process.env.NODE_ENV === 'development') console.error('[checkout] Anonymous auth failed:', anonErr)
          setError(anonErr?.message || 'Unable to start checkout. Please try again.')
          return
        }
        if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 1 done. User:', anonData.user.id)

        const userId = anonData.user.id
        const accessToken = anonData.session.access_token

        // 2. Attach email to anonymous user metadata
        if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 2: updating user metadata...')
        const { error: updateErr } = await supabase.auth.updateUser({
          data: { email: validEmail, name: cleanName, is_guest: true, ...acknowledgementMetadata(acknowledgement) },
        })
        if (updateErr && process.env.NODE_ENV === 'development') console.error('[checkout] updateUser error:', updateErr)

        // Refresh session so the new metadata is in the token
        const { data: refreshed } = await supabase.auth.refreshSession()
        freshToken = refreshed?.session?.access_token ?? accessToken
        if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 2 done, token refreshed')

        // 3. Create user profile
        if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 3: upserting user profile...')
        const { error: profileErr } = await supabase.from('user_profile').upsert({
          id: userId,
          email: validEmail,
          name: cleanName,
        })
        if (profileErr && process.env.NODE_ENV === 'development') console.error('[checkout] profile upsert error:', profileErr)
        if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 3 done')

      }

      // 4. Build ticket array matching edge function format (type integer, not UUID)
      const ticketsPayload = tickets
        .filter((t) => (counts[t.id] ?? 0) > 0)
        .map((t) => ({
          type: t.type,
          quantity: counts[t.id],
        }))
      if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 4: tickets payload:', JSON.stringify(ticketsPayload))

      // 5. Get quote
      if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 5: fetching quote...')
      const quoteRes = await fetch(`${SUPABASE_FUNCTIONS_URL}/quote-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${freshToken}`,
        },
        body: JSON.stringify({
          event_id: eventId,
          tickets: ticketsPayload,
          promo_code: appliedPromo?.code ?? null,
        }),
      })

      const quoteData = await quoteRes.json()
      if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 5 response:', quoteRes.status, JSON.stringify(quoteData))
      if (!quoteRes.ok || !quoteData.quote_id) {
        setError(quoteData.message || 'Failed to get price quote. Please try again.')
        return
      }

      // Never start a payment for a total the customer was not shown: if the
      // server's quote differs from what is on screen, show the quoted price
      // and let them confirm it with another tap.
      const quotedPricing = pricingFromBreakdown(quoteData.breakdown)
      if (quotedPricing && quotedPricing.totalMinor !== pricing.totalMinor) {
        setServerPricing(quotedPricing)
        setPriceNotice(`Your total was updated to ${formatMinor(quotedPricing.totalMinor)}. Please review and tap Pay again.`)
        return
      }

      // 6. Make payment
      if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 6: making payment...')
      const callbackUrl = `${window.location.origin}/e/${eventSlug}/confirmation`
      const makeRes = await fetch(`${SUPABASE_FUNCTIONS_URL}/make-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${freshToken}`,
        },
        body: JSON.stringify({
          event_id: eventId,
          tickets: ticketsPayload,
          quote_id: quoteData.quote_id,
          callback_url: callbackUrl,
          promo_code: appliedPromo?.code ?? null,
          expected_total: pricing.totalMinor / 100,
          phone: validPhone,
          tracking_ref: resolveTrackingRef(eventId, trackingRef, pageRefSeenAt.current),
        }),
      })

      const paymentData = await makeRes.json()
      if (process.env.NODE_ENV === 'development') console.log('[checkout] Step 6 response:', makeRes.status, JSON.stringify(paymentData))
      if (!makeRes.ok) {
        if (paymentData.code === 'ERR_TOTAL_CHANGED' || paymentData.code === 'ERR_QUOTE_STALE') {
          const changedPricing = pricingFromBreakdown(paymentData.breakdown)
          if (changedPricing) {
            setServerPricing(changedPricing)
            setPriceNotice(`Your total was updated to ${formatMinor(changedPricing.totalMinor)}. Please review and tap Pay again.`)
            return
          }
        }
        setError(paymentData.message || 'Failed to start payment. Please try again.')
        return
      }

      // 7. Handle free tickets
      if (paymentData.free && paymentData.reference) {
        window.location.href = `/e/${eventSlug}/confirmation?reference=${paymentData.reference}`
        return
      }

      // 8. Redirect to Paystack
      if (paymentData.authorization_url) {
        try {
          const payUrl = new URL(paymentData.authorization_url)
          if (payUrl.hostname !== 'checkout.paystack.com') {
            setError('Unexpected payment redirect. Please try again.')
            return
          }
        } catch {
          setError('Invalid payment URL received.')
          return
        }
        window.location.href = paymentData.authorization_url
        return
      }

      setError('Unexpected response from payment service.')
    } catch (err) {
      if (process.env.NODE_ENV === 'development') console.error('[checkout] Error at step:', err)
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Hide tiers whose sale window hasn't opened yet — only show tickets that
  // are currently on sale or already ended, per organizer feedback that
  // listing future phases ahead of time was confusing buyers.
  const visibleTickets = tickets.filter((t) => !ticketSaleStatus(t).saleStartDate)

  const allUnavailable = visibleTickets.every(
    (t) => !ticketSaleStatus(t).available || (t.available_quantity !== null && t.available_quantity <= 0),
  )

  // Earliest upcoming sale start among the hidden future tiers, if any — used
  // both for the fully-hidden empty state and the between-phases hint below,
  // so a buyer who lands while every visible tier is ended still learns
  // another phase is coming instead of just seeing a dead "Sales ended".
  const nextSaleStart = tickets
    .map((t) => ticketSaleStatus(t).saleStartDate)
    .filter((d): d is string => !!d)
    .sort()[0]

  // "Almost sold out" only when every on-sale tier has a known capacity, so
  // scarcity is never claimed for tiers without a limit.
  const onSaleTickets = visibleTickets.filter((t) => ticketSaleStatus(t).available)
  const capacityKnown = onSaleTickets.length > 0 &&
    onSaleTickets.every((t) => t.total_quantity !== null && t.available_quantity !== null)
  const totalCapacity = onSaleTickets.reduce((s, t) => s + (t.total_quantity ?? 0), 0)
  const remaining = onSaleTickets.reduce((s, t) => s + Math.max(t.available_quantity ?? 0, 0), 0)
  const almostSoldOut = capacityKnown && totalCapacity > 0 && remaining > 0 && remaining <= totalCapacity * 0.25
  const hype: Hype | null = allUnavailable ? null : almostSoldOut ? 'almost-sold-out' : sellingFast ? 'selling-fast' : null

  if (tickets.length === 0) {
    return (
      <div className="py-8 text-center text-[#8a887c]">
        No tickets available for this event.
      </div>
    )
  }

  if (visibleTickets.length === 0) {
    return (
      <div className="py-8 text-center text-[#8a887c]">
        {nextSaleStart ? `Ticket sales open ${formatSaleDate(nextSaleStart, null)}.` : 'Ticket sales are not currently open.'}
      </div>
    )
  }

  return (
    <div>
      {/* Ticket selection */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#2565D0]">
          Tickets
        </h2>
        {hype && <HypeBadge hype={hype} />}
      </div>

      <div className="space-y-3 mb-8">
        {visibleTickets.map((ticket) => {
          const count = counts[ticket.id] ?? 0
          const available = ticket.available_quantity
          const soldOut = available !== null && available <= 0
          const saleStatus = ticketSaleStatus(ticket)
          const unavailable = soldOut || !saleStatus.available
          const isLow = available !== null && available > 0 && available <= 10
          const atPresaleMax = ticket.presale_only && presaleTotal >= presaleMaxPerEmail
          const nextCount = count === 0 ? Math.max(1, ticket.min_per_order) : count + 1
          const atMax = atPresaleMax ||
            (available !== null && nextCount > available) ||
            (ticket.max_per_order !== null && nextCount > ticket.max_per_order) ||
            (ticket.presale_only && presaleTotal + (nextCount - count) > presaleMaxPerEmail)

          return (
            <div
              key={ticket.id}
              className={`border rounded-xl p-4 transition-colors ${
                unavailable
                  ? 'border-[#E4DFD1] bg-[#F4F2EC] opacity-70'
                  : count > 0
                  ? 'border-[#2565D0]/35 bg-[#2565D0]/5'
                  : 'border-[#E4DFD1] bg-[#F4F2EC]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className="font-bold text-[#191917]">{ticket.label}</span>
                  {ticket.presale_only && <span className="ml-2 rounded-full bg-[#2565D0]/10 px-2 py-1 text-xs font-semibold text-[#2565D0]">Early bird list</span>}
                  <span className="ml-2 font-medium text-[#5F5D54]">
                    {ticket.price === 0 ? 'Free' : `GH₵ ${displayTicketPrice(ticket.id, ticket.price)}`}
                  </span>
                </div>
                {isLow && !unavailable && (
                  <span className="text-xs font-semibold text-amber-600">
                    {available} left
                  </span>
                )}
              </div>

              {soldOut ? (
                <div className="py-2 text-center text-sm font-medium text-red-500">
                  Sold out
                </div>
              ) : unavailable ? (
                <div className="flex items-center justify-center rounded-lg border border-[#E7E2D4] bg-white px-3 py-2 text-center text-sm font-medium text-[#5F5D54]">
                  {saleStatus.label}
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-lg border border-[#E7E2D4] bg-white px-3 py-1">
                  <button
                    type="button"
                    onClick={() => decrement(ticket.id)}
                    className="flex h-9 w-9 items-center justify-center text-lg font-bold text-[#5F5D54] transition-colors hover:text-[#2565D0]"
                  >
                    &minus;
                  </button>
                  <span className="w-8 text-center text-base font-bold tabular-nums text-[#191917]">
                    {count}
                  </span>
                  <button
                    type="button"
                    onClick={() => increment(ticket.id)}
                    disabled={atMax}
                    className="flex h-9 w-9 items-center justify-center text-lg font-bold text-[#5F5D54] transition-colors hover:text-[#2565D0] disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              )}
              {ticket.description && (
                <p className="mt-3 whitespace-pre-line break-words text-sm leading-6 text-[#5F5D54]">
                  {ticket.description}
                </p>
              )}
              {ticket.presale_only && (
                <div className="mt-2 text-xs text-[#5F5D54]">
                  <p>Only for emails on the early bird list. Use the email you signed up with.</p>
                  {atPresaleMax && <p className="mt-1 font-semibold">Max {presaleMaxPerEmail} early bird tickets per person</p>}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Between-phases hint: every visible tier is ended/sold out, but
          another tier opens later — say so instead of leaving a dead end. */}
      {allUnavailable && nextSaleStart && (
        <p className="-mt-6 mb-8 text-sm text-[#5F5D54]">
          More tickets go on sale {formatSaleDate(nextSaleStart, null)}.
        </p>
      )}

      {/* Email + name */}
      {totalTickets > 0 && (
        <div className="space-y-3 mb-6">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-semibold text-[#191917]">
              Email address <span className="text-red-500">*</span>
            </label>
            <input
              id="email"
              type="email"
              required
              maxLength={254}
              placeholder="you@example.com"
              value={email}
              readOnly={buyer.accountMode}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailSuggestion(null)
              }}
              onBlur={() => { if (!buyer.accountMode) setEmailSuggestion(suggestEmailDomain(email)) }}
              className="w-full rounded-lg border border-[#E4DFD1] bg-white px-4 py-2.5 text-sm text-[#191917] placeholder:text-[#8a887c] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#2565D0]"
            />
            {buyer.accountMode ? (
              <p className="mt-1 text-xs text-[#5F5D54]">Buying as {buyer.account?.email}.{' '}<button type="button" onClick={useAnotherEmail} className="font-semibold text-[#2565D0] underline">Use another email</button></p>
            ) : unresolvedSuggestion ? (
              <div className="mt-1.5 rounded-lg border border-[#2565D0]/25 bg-[#2565D0]/5 p-2.5">
                <p className="mb-2 text-xs text-[#191917]">
                  Did you mean <span className="font-semibold">{unresolvedSuggestion}</span>?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(unresolvedSuggestion)
                      setEmailSuggestion(null)
                    }}
                    className="rounded-full bg-[#2565D0] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E56B5]"
                  >
                    Use {unresolvedSuggestion}
                  </button>
                  <button
                    type="button"
                    onClick={() => setKeptEmail(email)}
                    className="rounded-full border border-[#C8C3B2] px-3 py-1.5 text-xs font-semibold text-[#191917] transition-colors hover:border-[#191917]"
                  >
                    Keep {email}
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-xs text-[#8a887c]">
                Your tickets and QR code will be sent here
              </p>
            )}
          </div>
          {!buyer.accountMode && <div>
            <label htmlFor="confirm-email" className="mb-1 block text-sm font-semibold text-[#191917]">
              Confirm email address <span className="text-red-500">*</span>
            </label>
            <input
              id="confirm-email"
              type="email"
              required
              maxLength={254}
              placeholder="you@example.com"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              autoComplete="off"
              className="w-full rounded-lg border border-[#E4DFD1] bg-white px-4 py-2.5 text-sm text-[#191917] placeholder:text-[#8a887c] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#2565D0]"
            />
          </div>}
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-semibold text-[#191917]">
              Phone number <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              {/* A native select keeps the country list accessible and uses
                  the phone's own picker; the box on top shows flag and code. */}
              <div className="relative shrink-0 rounded-lg focus-within:ring-2 focus-within:ring-[#2565D0]">
                <div
                  aria-hidden="true"
                  className="flex h-full items-center gap-1.5 rounded-lg border border-[#E4DFD1] bg-white px-3 text-sm text-[#191917]"
                >
                  <span className="text-lg leading-none">{flagEmoji(phoneCountry)}</span>
                  <span className="tabular-nums">+{phoneCountryDial(phoneCountry)}</span>
                  <svg className="h-3 w-3 text-[#8a887c]" viewBox="0 0 12 12" fill="none">
                    <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <select
                  aria-label={`Country code: ${phoneCountryName(phoneCountry)}`}
                  value={phoneCountry}
                  onChange={(e) => {
                    if (isPhoneCountry(e.target.value)) setPhoneCountry(e.target.value)
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                >
                  {PHONE_COUNTRIES.map(([code, name, dial]) => (
                    <option key={code} value={code}>
                      {`${flagEmoji(code)} ${name} (+${dial})`}
                    </option>
                  ))}
                </select>
              </div>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                required
                maxLength={32}
                placeholder={phoneCountry === 'GH' ? '024 123 4567' : 'Phone number'}
                value={phone}
                onChange={(e) => {
                  const split = splitInternationalInput(e.target.value, phoneCountry)
                  if (split) setPhoneCountry(split.country)
                  setPhone(split?.national ?? e.target.value)
                }}
                className="min-w-0 flex-1 rounded-lg border border-[#E4DFD1] bg-white px-4 py-2.5 text-sm text-[#191917] placeholder:text-[#8a887c] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#2565D0]"
              />
            </div>
          </div>
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-semibold text-[#191917]">
              Name {buyer.accountMode
                ? !nameReadOnly && <span className="text-red-500">*</span>
                : <span className="font-normal text-[#8a887c]">(recommended)</span>}
            </label>
            <input
              id="name"
              type="text"
              required={buyer.accountMode && !nameReadOnly}
              maxLength={100}
              placeholder="Your name"
              value={name}
              readOnly={nameReadOnly}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#E4DFD1] bg-white px-4 py-2.5 text-sm text-[#191917] placeholder:text-[#8a887c] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#2565D0]"
            />
          </div>
        </div>
      )}

      {/* Promo code */}
      {totalTickets > 0 && (
        <div className="mb-6">
          <label htmlFor="promo-code" className="mb-1 block text-sm font-semibold text-[#191917]">
            Promo code
          </label>
          <div className="flex gap-2">
            <input
              id="promo-code"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              className="min-w-0 flex-1 rounded-lg border border-[#E4DFD1] bg-white px-4 py-2.5 text-sm text-[#191917] placeholder:text-[#8a887c] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#2565D0]"
              placeholder="Enter promo code"
            />
            <button
              type="button"
              onClick={applyPromoCode}
              className="rounded-lg border border-[#2565D0] px-4 py-2.5 text-sm font-semibold text-[#2565D0] transition-colors hover:bg-[#2565D0]/5"
            >
              Apply
            </button>
          </div>
          {promoMessage && <p className="mt-2 text-sm font-medium text-green-700">{promoMessage}</p>}
          {promoError && <p className="mt-2 text-sm font-medium text-red-600">{promoError}</p>}
        </div>
      )}

      {/* Organizer terms the buyer must agree to (lib/checkout-acknowledgement.ts) */}
      {totalTickets > 0 && acknowledgement && (
        <label
          ref={acknowledgementRef}
          className={`mb-6 flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
            acknowledgementMissing && !acknowledged
              ? 'border-red-300 bg-red-50'
              : acknowledged
              ? 'border-[#2565D0]/35 bg-[#2565D0]/5'
              : 'border-[#E4DFD1] bg-[#F4F2EC]'
          }`}
        >
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => {
              setAcknowledged(e.target.checked)
              if (e.target.checked && acknowledgementMissing) {
                setAcknowledgementMissing(false)
                setError(null)
              }
            }}
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#2565D0]"
          />
          <span className="text-sm leading-relaxed text-[#5F5D54]">
            {acknowledgement.terms}{' '}
            <span className="font-semibold text-[#191917]">{acknowledgement.emphasis}</span>
          </span>
        </label>
      )}

      {/* Price changed since it was displayed */}
      {priceNotice && (
        <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-800">
          {priceNotice}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-medium rounded-lg p-3 mb-4">
          {error}
        </div>
      )}

      {buyer.error && <p role="alert" className="mb-3 text-sm text-red-600">{buyer.error}</p>}
      {buyer.account && buyer.guest && <p className="mb-3 text-sm text-[#5F5D54]">Paying as a guest signs you out on this browser.</p>}
      {/* Checkout button */}
      <div className="sticky bottom-4">
        <OrderSummary
          ticketCount={totalTickets}
          subtotalMinor={pricing.subtotalMinor - displayFeeMinor}
          discountMinor={pricing.discountMinor}
          promoCode={appliedPromo?.code ?? null}
          serviceFeeMinor={pricing.serviceFeeMinor + displayFeeMinor}
          totalMinor={pricing.totalMinor}
        />
        {totalTickets > 0 && email && (
          <p className="mb-2 text-center text-xs text-[#5F5D54]">
            Tickets will be sent to: <span className="font-semibold text-[#191917]">{email}</span>
          </p>
        )}
        <button
          type="button"
          onClick={handleCheckout}
          disabled={loading || !buyer.ready || !!buyer.error || totalTickets === 0 || allUnavailable || !!unresolvedSuggestion}
          className="w-full rounded-xl bg-[#2565D0] py-3.5 text-base font-semibold text-white shadow-sm transition-all hover:bg-[#1E56B5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Processing...
            </span>
          ) : totalTickets === 0 ? (
            'Select tickets'
          ) : pricing.totalMinor === 0 ? (
            `Claim ${totalTickets} Free Ticket${totalTickets > 1 ? 's' : ''}`
          ) : (
            `Pay ${formatMinor(pricing.totalMinor)} for ${totalTickets} Ticket${totalTickets > 1 ? 's' : ''}`
          )}
        </button>
      </div>
    </div>
  )
}
