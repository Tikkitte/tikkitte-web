'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { balanceMoney, formatBalanceDate } from '@/lib/table-balance'

export type TableBooking = {
  package_id: string; table_code: string; tier_name: string; guests: number; reference: string; short_reference: string
  contact_name: string | null; phone: string | null; instagram: string | null; nickname: string; deposit: number; fee: number; balance: number
  paid_at: string; deadline: string; balance_paid_at: string | null; balance_paid_by_name: string | null; redeemed: boolean
}
export type TableBookingsData = { bookings: TableBooking[]; releases: { table_code: string; short_reference: string; nickname: string; released_at: string; released_by: string | null }[] }
export type BookingAction = 'balance_paid' | 'balance_unpaid' | 'released'
type Result = { data?: TableBookingsData; error?: string }
export type BookingActions = { load: (eventId: string) => Promise<Result>; mutate: (packageId: string, reference: string, action: BookingAction) => Promise<{ error?: string }> }
const browserActions: BookingActions = {
  async load(eventId) {
    const { data, error } = await createClient().rpc('get_event_table_bookings', { p_event_id: eventId })
    return error ? { error: 'Could not load table bookings.' } : { data: data as TableBookingsData }
  },
  async mutate(packageId, reference, action) {
    const { error } = await createClient().rpc(action === 'released' ? 'release_table_reservation' : 'set_table_balance_paid', {
      p_package_id: packageId, p_payment_reference: reference, ...(action === 'released' ? {} : { p_paid: action === 'balance_paid' }),
    })
    return error ? { error: error.message.includes('ERR_STALE_BOOKING') ? 'This booking changed. Refresh to see the latest.' : 'Could not change this booking. Refresh to check its current status.' } : {}
  },
}
export default function TableBookings({ eventId, cap, payee = 'LTL', selectedPackageId, capacity, onData, onChanged, actions = browserActions }: {
  eventId: string; cap: string; payee?: string; selectedPackageId?: string; capacity?: number; onData?: (data: TableBookingsData) => void; onChanged?: () => void; actions?: BookingActions
}) {
  const [data, setData] = useState<TableBookingsData | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    try {
      const result = await actions.load(eventId)
      if (result.error) { setMessage(result.error); return }
      if (result.data) { setData(result.data); onData?.(result.data) }
    } catch { setMessage('Could not load table bookings.') }
  }, [eventId, actions, onData])
  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), 15000)
    return () => clearInterval(timer)
  }, [refresh])
  async function change(booking: TableBooking, action: BookingAction) {
    const prompt = action === 'released'
      ? `Release ${booking.table_code}? The deposit stays with ${payee}, the buyer's QR stops working, and the table goes back on sale. This can't be undone.`
      : action === 'balance_paid'
        ? `Mark the ${balanceMoney(booking.balance)} balance for ${booking.table_code} (${booking.nickname}) as paid? After ${formatBalanceDate(cap)} this can't be undone.`
        : `Mark the balance for ${booking.table_code} (${booking.nickname}) as unpaid?`
    if (!window.confirm(prompt)) return
    setBusy(true); setMessage('')
    try {
      const result = await actions.mutate(booking.package_id, booking.reference, action)
      setMessage(result.error ?? 'Booking updated.')
      await refresh(); onChanged?.()
    } catch { setMessage('Could not change this booking. Refresh to check its current status.') }
    finally { setBusy(false) }
  }
  if (!data) return <p role="status" className="mt-4 text-sm">{message || 'Loading table bookings…'}</p>
  const beforeCap = Date.now() < Date.parse(cap)
  const unpaid = data.bookings.filter(b => !b.balance_paid_at)
  const overdue = unpaid.filter(b => Date.now() > Date.parse(b.deadline))
  const visible = selectedPackageId ? data.bookings.filter(b => b.package_id === selectedPackageId) : data.bookings
  return <section className="mt-5 space-y-4" aria-label="Table bookings">
    <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      <p className="create-card p-3">Reserved<br /><strong>{data.bookings.length}{capacity != null ? ` / ${capacity}` : ''}</strong></p>
      <p className="create-card p-3">Paid in full<br /><strong>{data.bookings.length - unpaid.length}</strong></p>
      <p className="create-card p-3">Balance outstanding<br /><strong>{balanceMoney(unpaid.reduce((sum, b) => sum + Number(b.balance), 0))}</strong></p>
      <p className="create-card p-3">Overdue<br /><strong>{overdue.length}</strong></p>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {visible.map(b => <article key={b.reference} className="create-card space-y-2 p-4 text-sm">
      <h3 className="font-semibold">{b.table_code} · {b.tier_name}</h3>
      <p>{b.contact_name} · {b.nickname}</p>
      <p className="flex flex-wrap gap-4">{b.phone && <a href={`tel:${b.phone}`} className="underline">{b.phone}</a>}{b.instagram && <a href={`https://www.instagram.com/${encodeURIComponent(b.instagram)}/`} className="underline">@{b.instagram}</a>}</p>
      <p>{b.short_reference}</p><p className="break-all font-mono text-xs">{b.reference}</p>
      <p>Deposit: {balanceMoney(b.deposit)} · Fee: {balanceMoney(b.fee)} · Balance: {balanceMoney(b.balance)}</p>
      <p>Deposit paid: {formatBalanceDate(b.paid_at)}</p><p>Deadline: {formatBalanceDate(b.deadline)} {!b.balance_paid_at && Date.now() > Date.parse(b.deadline) && <strong className="text-red-700">Overdue</strong>}</p>
      <p>{b.balance_paid_at ? `Balance received, marked by ${b.balance_paid_by_name ?? 'staff'} on ${formatBalanceDate(b.balance_paid_at)}` : 'Balance due'}{b.redeemed ? ' · Checked in' : ''}</p>
      <div className="flex flex-wrap gap-2">
        {!b.balance_paid_at && <button disabled={busy} onClick={() => void change(b, 'balance_paid')} className="create-focus min-h-11 rounded-full bg-[#191917] px-4 text-white disabled:opacity-50">Mark balance paid</button>}
        {b.balance_paid_at && beforeCap && !b.redeemed && <button disabled={busy} onClick={() => void change(b, 'balance_unpaid')} className="create-focus min-h-11 rounded-full border px-4 disabled:opacity-50">Mark as unpaid</button>}
        {beforeCap && !b.balance_paid_at && !b.redeemed && Date.now() > Date.parse(b.deadline) && <button disabled={busy} onClick={() => void change(b, 'released')} className="create-focus min-h-11 rounded-full border border-red-300 px-4 text-red-700 disabled:opacity-50">Release table</button>}
      </div>
    </article>)}
    <div><h3 className="font-semibold">Released tables</h3>{data.releases.length ? <ul className="mt-2 space-y-2 text-sm">{data.releases.map((r, i) => <li key={`${r.short_reference}-${i}`}>{r.table_code} · {r.short_reference} · {r.nickname} · {formatBalanceDate(r.released_at)} · {r.released_by ?? 'Staff'}</li>)}</ul> : <p className="mt-2 text-sm">No released tables.</p>}</div>
  </section>
}
