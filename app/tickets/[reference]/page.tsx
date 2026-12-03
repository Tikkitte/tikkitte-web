import TableInstagram from '@/components/TableInstagram'
import { balanceMessage, balanceMoney, formatBalanceDate, type BalanceTerms } from '@/lib/table-balance'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { isValidReference } from '@/lib/validation'
import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { formatDate } from '@/lib/format'
import TicketQrCode from './TicketQrCode'
import { displayFeeGhs, displayTicketPrice, paidUnitPrices } from '@/lib/display-price'

type Props = {
  params: Promise<{ reference: string }>
}

type TicketRow = {
  id: string
  quantity: number
  qr_code: string | null
  ticket_type_id: string | null
  ticket: {
    label: string | null
    price: number | null
  } | null
}

type EventRow = {
  id: string
  slug: string | null
  name: string
  date: string
  time: string | null
  venue: string | null
  image: string[] | null
  maps_link: string | null
}

type ReservationStatus = { state: 'balance_due' | 'paid_in_full' | 'released' | 'redeemed'; deadline: string; balance_cents: number; released_at: string | null }

type PaymentRow = {
  paid_at: string | null
  status: string
  amount: number | null
  service_fee_cents: number | null
  metadata: unknown
  // The legacy email copy stays dormant; payments has no email column.
  email?: never
  event: EventRow | null
}

// Cached per request so generateMetadata and the page share one fetch.
const getTicketData = cache(async (reference: string) => {
  if (!isValidReference(reference)) return null

  const supabase = await createClient()

  // Both lookups only need the reference, so they run in parallel. The event
  // comes back embedded through payments.event_id.
  const [paymentResult, ticketsResult] = await Promise.all([
    supabase
      .from('payments')
      .select('paid_at, status, amount, service_fee_cents, metadata, event:event_id(id, slug, name, date, time, venue, image, maps_link)')
      .eq('reference', reference)
      .maybeSingle()
      .overrideTypes<PaymentRow, { merge: false }>(),
    supabase
      .from('user_ticket')
      .select('id, quantity, qr_code, ticket_type_id, ticket:ticket_type_id(label, price)')
      .eq('payment_reference', reference)
      .overrideTypes<TicketRow[], { merge: false }>(),
  ])

  if (paymentResult.error) {
    console.error('[ticket-page] failed to load payment:', paymentResult.error.message)
  }
  if (ticketsResult.error) {
    console.error('[ticket-page] failed to load tickets:', ticketsResult.error.message)
  }

  const payment = paymentResult.data
  if (!payment || (payment.status !== 'success' && payment.status !== 'free')) return null

  let reservation: ReservationStatus | null = null
  const metadata = payment.metadata as { balance_terms?: BalanceTerms } | null
  if (metadata?.balance_terms) {
    const { data: status, error } = await supabase.rpc('get_table_reservation_status', { p_reference: reference })
    if (error || !status) throw new Error('Could not load the table reservation status.')
    reservation = status as ReservationStatus
  }
  return {
    reservation,
    payment,
    userTickets: ticketsResult.data ?? [],
    event: payment.event,
  }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { reference } = await params
  const data = await getTicketData(reference)
  if (!data?.event) return { title: 'Ticket Not Found | Tikkitte' }
  return {
    title: `Tickets for ${data.event.name} | Tikkitte`,
    robots: 'noindex',
  }
}

export default async function TicketPage({ params }: Props) {
  const { reference } = await params
  const data = await getTicketData(reference)
  if (!data) notFound()

  const { payment, userTickets, event, reservation } = data
  const totalAmount = payment.amount ? Number(payment.amount) / 100 : 0
  // Display-only: part of some ticket prices is shown as fees (lib/display-price.ts).
  // Uses the price this order was paid at, so a later price change can't alter it.
  const paidPrices = paidUnitPrices(payment.metadata)
  const unitPriceOf = (ut: TicketRow) =>
    (ut.ticket_type_id ? paidPrices.get(ut.ticket_type_id) : undefined) ?? ut.ticket?.price ?? null
  const displayFeeAmount = userTickets.reduce((sum, ut) => {
    const price = unitPriceOf(ut)
    return sum + (price != null ? displayFeeGhs(ut.ticket_type_id, price) * ut.quantity : 0)
  }, 0)
  const serviceFeeAmount = Number(payment.service_fee_cents ?? 0) / 100 + displayFeeAmount
  const metadata = payment.metadata && typeof payment.metadata === 'object'
    ? payment.metadata as Record<string, unknown>
    : {}
  const tableDetails = typeof metadata.table_package_id === 'string'
    ? {
        tableCode: String(metadata.table_code ?? ''),
        tierName: String(metadata.tier_name ?? ''),
        guestCapacity: Number(metadata.guest_capacity ?? 0),
        deposit: Number(metadata.deposit ?? totalAmount),
        minSpend: Number(metadata.min_spend ?? 0),
        depositCounts: metadata.deposit_counts_toward_min_spend !== false,
      }
    : null

  const terms = metadata.balance_terms as BalanceTerms | undefined

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      {payment.email && (
        <p className="mb-6 rounded-xl border border-[#E4DFD1] bg-white px-4 py-3 text-center text-sm text-[#5F5D54]">
          A copy has also been sent to <span className="font-semibold text-[#191917]">{payment.email}</span>
        </p>
      )}

      {/* Event info */}
      {event && (
        <div className="mb-8">
          <h1 className="mb-2 font-anton font-normal text-[clamp(34px,7vw,54px)] uppercase leading-[1.02] text-[#191917]">{event.name}</h1>
          <div className="flex flex-col gap-1 text-sm text-[#5F5D54]">
            <div className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span>{formatDate(event.date)}</span>
            </div>
            {event.venue && (
              <div className="flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" />
                </svg>
                {event.maps_link ? (
                  <a href={event.maps_link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#2565D0]">
                    {event.venue}
                  </a>
                ) : (
                  <span>{event.venue}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tickets */}
      <h2 className="mb-1 text-sm font-bold uppercase tracking-[0.16em] text-[#2565D0]">
        {terms ? 'Your table' : 'Your Tickets'}
      </h2>
      <p className="mb-4 text-xs text-[#8a887c]">
        {reservation?.state === 'released' ? 'Reservation released' : terms ? 'Screenshot or save your QR so it is on hand even offline.' : "Screenshot or save each QR code below so it's on hand even offline."}
      </p>

      <div className="space-y-4 mb-8">
        {userTickets.map((ut) => (
          <div
            key={ut.id}
            className="rounded-[24px] border border-[#E4DFD1] bg-white p-5 shadow-[0_18px_50px_rgba(25,25,23,0.06)]"
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <p className="font-semibold text-[#191917]">
                  {tableDetails ? `Table ${tableDetails.tableCode}` : (ut.ticket?.label ?? 'Ticket')}
                </p>
                <p className="text-sm text-[#5F5D54]">
                  {tableDetails ? `One QR · admits ${tableDetails.guestCapacity} guests` : `Qty: ${ut.quantity}`}
                  {!tableDetails && unitPriceOf(ut) != null && (
                    <span> &middot; {unitPriceOf(ut) === 0 ? 'Free' : `GH₵ ${displayTicketPrice(ut.ticket_type_id, unitPriceOf(ut)!)}`}</span>
                  )}
                </p>
                {tableDetails && terms && reservation && (
                  <div className="mt-3 rounded-xl bg-[#EFFBFE] p-3 text-sm text-[#164E63]">
                    {reservation.state === 'released' ? <p>This reservation was released on {reservation.released_at ? formatBalanceDate(reservation.released_at) : 'the recorded release date'} because the balance wasn&apos;t paid by the deadline. The deposit is non-refundable.</p> : <>
                      <p className="font-semibold">{tableDetails.tierName}</p>
                      <p>Table nickname: {String(metadata.table_nickname ?? '')}</p>
                      <p>Guests: {tableDetails.guestCapacity}</p>
                      <p>Deposit paid: {balanceMoney(Math.round(tableDetails.deposit * 100))}</p>
                      <p>Processing fee paid: {balanceMoney(Number(payment.service_fee_cents ?? 0))}</p>
                      <p>Collect all {tableDetails.guestCapacity} wristbands at the entrance with this QR. You&apos;re responsible for handing them to your guests.</p>
                      {reservation.state === 'balance_due' ? <><p>Balance to {terms.payee}: {balanceMoney(reservation.balance_cents)}, due by {formatBalanceDate(reservation.deadline)}.</p><p>No cash on the day.</p><p>The QR only works at the door once {terms.payee} confirms the balance.</p></> : <p className="font-semibold">{reservation.state === 'redeemed' ? 'Checked in' : 'Balance received'}</p>}
                    </>}
                  </div>
                )}
                {tableDetails && !terms && (
                  <div className="mt-3 rounded-xl bg-[#EFFBFE] p-3 text-sm text-[#164E63]">
                    <p className="font-semibold">{tableDetails.tierName}</p>
                    <p>Deposit paid: GHS {tableDetails.deposit.toLocaleString('en-GH')}</p>
                    <p>Minimum spend: GHS {tableDetails.minSpend.toLocaleString('en-GH')}</p>
                    <p>{tableDetails.depositCounts ? 'Deposit counts toward minimum spend.' : 'Deposit is separate from minimum spend.'}</p>
                    <p>Minimum due at venue: GHS {(tableDetails.depositCounts ? Math.max(0, tableDetails.minSpend - tableDetails.deposit) : tableDetails.minSpend).toLocaleString('en-GH')}</p>
                  </div>
                )}
              </div>
              <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                {reservation?.state === 'released' ? 'Released' : reservation?.state === 'redeemed' ? 'Checked in' : 'Confirmed'}
              </span>
            </div>

            {/* QR Code */}
            {reservation?.state !== 'released' && <TicketQrCode ticketId={ut.id} initialQrCode={ut.qr_code} />}
            {terms && tableDetails && reservation?.state === 'balance_due' && <TableInstagram handle={terms.instagram} message={balanceMessage({ reference, terms, code: tableDetails.tableCode, tier: tableDetails.tierName, nickname: String(metadata.table_nickname ?? '') })} />}
          </div>
        ))}
      </div>

      {/* Order summary */}
      <div className="mb-8 rounded-[24px] border border-[#E4DFD1] bg-white p-5">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-[#8a887c]">
          Order Summary
        </h3>
        <div className="flex justify-between text-sm mb-2">
          <span className="text-[#5F5D54]">Tickets</span>
          <span className="font-semibold text-[#191917]">
            {userTickets.length} ticket{userTickets.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="flex justify-between text-sm mb-2">
          <span className="text-[#5F5D54]">Reference</span>
          <span className="font-mono text-xs text-[#191917]">{reference}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-[#5F5D54]">Total</span>
          <span className="font-semibold text-[#191917]">
            {totalAmount === 0 ? 'Free' : `GH₵ ${totalAmount.toFixed(2)}`}
          </span>
        </div>
        {serviceFeeAmount > 0 && (
          <p className="mt-1 text-right text-xs text-[#8a887c]">
            {terms ? `Processing fee: ${balanceMoney(Math.round(serviceFeeAmount * 100))}` : `Includes GH₵ ${serviceFeeAmount.toFixed(2)} service fee`}
          </p>
        )}
      </div>

      {event?.image?.[0] && (
        <div className="mb-8 overflow-hidden rounded-[24px] border border-[#E4DFD1] bg-white">
          <Image
            src={event.image[0]}
            alt={event.name}
            width={320}
            height={569}
            sizes="320px"
            quality={75}
            className="mx-auto aspect-[9/16] h-auto w-full max-w-[320px] object-cover"
          />
        </div>
      )}

      {/* Back to event link */}
      {event && (
        <Link
          href={`/e/${event.slug ?? event.id}`}
          className="block w-full rounded-full border border-[#C8C3B2] py-3 text-center text-sm font-semibold text-[#191917] transition-colors hover:border-[#191917]"
        >
          View Event
        </Link>
      )}
    </main>
  )
}
