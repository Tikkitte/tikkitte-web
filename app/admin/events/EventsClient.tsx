'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import SortSelect from '../SortSelect'
import { formatGhs } from '../sales-summary'
import TableBookingsPanel from './TableBookingsPanel'
import FeeTermsPanel from './FeeTermsPanel'
import EventFinancials from './EventFinancials'
import PresalePanel from './PresalePanel'
import TrackingLinksPanel from './TrackingLinksPanel'

export type EventFeeAdminRow = {
  id: string
  name: string
  slug: string | null
  date: string | null
  organizer_id: string | null
  published: boolean
  cancellation_requested_at: string | null
  cancelled: boolean
  listed: boolean
  table_balance_payee?: string | null
  table_balance_due_by?: string | null
  fee_percent: number | null
  organizer?: {
    id: string
    display_name: string
    email: string
  }
  sales: { ticketsSold: number; revenueCents: number; commissionCents: number } | null
}

type EventSort = 'date_desc' | 'date_asc' | 'revenue' | 'tickets' | 'commission' | 'fee' | 'name'

const EVENT_SORTS = [
  ['date_desc', 'Event date, newest'],
  ['date_asc', 'Event date, oldest'],
  ['revenue', 'Revenue'],
  ['tickets', 'Tickets sold'],
  ['commission', 'Commission earned'],
  ['fee', 'Commission rate'],
  ['name', 'Name'],
] as const satisfies readonly (readonly [EventSort, string])[]

// Rows arrive newest date first, so Array.sort's stability keeps that as the
// tie-break for every metric. Undated events stay last in both date orders.
function sortEvents(rows: EventFeeAdminRow[], sort: EventSort) {
  if (sort === 'date_desc') return rows
  const byDesc = (value: (row: EventFeeAdminRow) => number) => [...rows].sort((a, b) => value(b) - value(a))
  switch (sort) {
    case 'date_asc': return [...rows].sort((a, b) => !a.date || !b.date ? Number(!a.date) - Number(!b.date) : a.date.localeCompare(b.date))
    case 'revenue': return byDesc(row => row.sales?.revenueCents ?? 0)
    case 'tickets': return byDesc(row => row.sales?.ticketsSold ?? 0)
    case 'commission': return byDesc(row => row.sales?.commissionCents ?? 0)
    case 'fee': return byDesc(row => row.fee_percent ?? -1)
    case 'name': return [...rows].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  }
}

function formatDate(value: string | null) {
  if (!value) return 'Date TBA'

  const [year, month, day] = value.split('-').map(Number)

  if (![year, month, day].every(Number.isFinite)) return 'Date TBA'

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function EventsClient({ rows }: { rows: EventFeeAdminRow[] }) {
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null)
  const [financialsEventId, setFinancialsEventId] = useState<string | null>(null)
  const [presaleEventId, setPresaleEventId] = useState<string | null>(null)
  const [trackingEventId, setTrackingEventId] = useState<string | null>(null)
  const [financialsVersion, setFinancialsVersion] = useState<Record<string, number>>({})
  const [sort, setSort] = useState<EventSort>('date_desc')
  const sortedRows = useMemo(() => sortEvents(rows, sort), [rows, sort])

  return (
    <section className="create-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tikkitte-cream-border)] px-5 py-4">
        <div>
          <p className="text-sm font-semibold">{rows.length.toLocaleString()} events</p>
          <p className="mt-1 text-xs text-[var(--tikkitte-ink-faint)]">Review event financials and set buyer fees and commissions for future orders.</p>
        </div>
        <SortSelect value={sort} options={EVENT_SORTS} onChange={setSort} />
      </div>
      {rows.length === 0 ? (
        <div className="px-5 py-12 text-center text-sm text-[var(--tikkitte-ink-faint)]">No events found.</div>
      ) : (
        <div className="divide-y divide-[var(--tikkitte-cream-border)]">
          {sortedRows.map((event) => {
            const expanded = expandedEventId === event.id
            return (
              <article key={event.id} className="px-5 py-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{event.name}</h2>
                      <span className="rounded-full bg-[#d9e4fa] px-2.5 py-1 text-[10px] font-bold uppercase text-[#2565d0]">{event.fee_percent ?? '—'}% default commission</span>
                      {!event.listed && <span className="rounded-full bg-[#d9e4fa] px-2.5 py-1 text-[10px] font-bold uppercase text-[#2565d0]">Unlisted</span>}
                      {event.cancellation_requested_at && !event.cancelled && <span className="rounded-full bg-[#fff2c7] px-2.5 py-1 text-[10px] font-bold">Cancellation requested</span>}
                      {event.cancelled && <span className="rounded-full bg-[#fde9e7] px-2.5 py-1 text-[10px] font-bold uppercase text-[#a8322d]">Cancelled</span>}
                    </div>
                    <p className="mt-1 text-sm text-[var(--tikkitte-ink-soft)]">{event.organizer?.display_name ?? 'Unknown organizer'} · {formatDate(event.date)}</p>
                    <p className="mt-0.5 truncate text-xs text-[var(--tikkitte-ink-faint)]">{event.organizer?.email ?? 'No organizer email'}</p>
                    {event.sales && <p className="mt-1 text-xs tabular-nums text-[var(--tikkitte-ink-soft)]">{event.sales.ticketsSold.toLocaleString()} sold · {formatGhs(event.sales.revenueCents)} revenue · {formatGhs(event.sales.commissionCents)} commission</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link href={`/e/${event.slug ?? event.id}`} target="_blank" rel="noreferrer" className="create-focus inline-flex min-h-11 items-center rounded-full border border-[var(--tikkitte-cream-border)] px-4 text-xs font-semibold hover:bg-[var(--tikkitte-cream)]">Public page ↗</Link>
                    <button
                      type="button"
                      onClick={() => setFinancialsEventId(financialsEventId === event.id ? null : event.id)}
                      aria-expanded={financialsEventId === event.id}
                      aria-controls={`financials-${event.id}`}
                      className="create-focus min-h-11 rounded-full border border-[var(--tikkitte-cream-border)] px-4 text-xs font-semibold hover:bg-[var(--tikkitte-cream)]"
                    >
                      {financialsEventId === event.id ? 'Close financials' : 'Financials'}
                    </button>
                    <button type="button" onClick={() => setTrackingEventId(trackingEventId === event.id ? null : event.id)} aria-expanded={trackingEventId === event.id} aria-controls={`tracking-${event.id}`} className="create-focus min-h-11 rounded-full border border-[var(--tikkitte-cream-border)] px-4 text-xs font-semibold hover:bg-[var(--tikkitte-cream)]">
                      {trackingEventId === event.id ? 'Close tracking links' : 'Tracking links'}
                    </button>
                    <button type="button" onClick={() => setPresaleEventId(presaleEventId === event.id ? null : event.id)} aria-expanded={presaleEventId === event.id} aria-controls={`presale-${event.id}`} className="create-focus min-h-11 rounded-full border border-[var(--tikkitte-cream-border)] px-4 text-xs font-semibold hover:bg-[var(--tikkitte-cream)]">
                      {presaleEventId === event.id ? 'Close early bird' : 'Early bird'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedEventId(expanded ? null : event.id)}
                      aria-expanded={expanded}
                      className="create-focus min-h-11 rounded-full bg-[#191917] px-5 text-xs font-semibold text-white hover:bg-black"
                    >
                      {expanded ? 'Close' : 'Fee terms'}
                    </button>
                  </div>
                </div>
                {presaleEventId === event.id && <div id={`presale-${event.id}`}><PresalePanel eventId={event.id} /></div>}
                {trackingEventId === event.id && <div id={`tracking-${event.id}`}><TrackingLinksPanel eventId={event.id} /></div>}
                {expanded && event.table_balance_due_by && <TableBookingsPanel eventId={event.id} cap={event.table_balance_due_by} payee={event.table_balance_payee ?? undefined} />}
                {expanded && <FeeTermsPanel eventId={event.id} onSaved={() => setFinancialsVersion((v) => ({ ...v, [event.id]: (v[event.id] ?? 0) + 1 }))} />}
                {financialsEventId === event.id && (
                  <div id={`financials-${event.id}`}>
                    <EventFinancials key={`${event.id}:${financialsVersion[event.id] ?? 0}`} eventId={event.id} />
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
