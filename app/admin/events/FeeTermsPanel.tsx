'use client'

import { useEffect, useState, useTransition } from 'react'
import type { EventFeeTerms, FeeTerm } from '@/lib/types'
import { getEventFeeTerms, setEventFeeTerms } from './fee-terms-actions'

function FeeRow({ eventId, term, reason, saving, onSaving, onSaved }: { eventId: string; term: FeeTerm; reason: string; saving: boolean; onSaving: (saving: boolean) => void; onSaved: (data: EventFeeTerms) => void }) {
  const [buyer, setBuyer] = useState(term.buyerFeePercent == null ? '' : String(term.buyerFeePercent))
  const [commission, setCommission] = useState(term.commissionPercent == null ? '' : String(term.commissionPercent))
  const [perGuest, setPerGuest] = useState(term.commissionPerGuestCents == null ? '' : String(term.commissionPerGuestCents / 100))
  const [message, setMessage] = useState('')
  const [pending, startTransition] = useTransition()
  const label = term.saleKind === 'ticket' ? 'Tickets' : 'Tables'
  function save(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return
    setMessage('')
    if (perGuest.trim() && commission.trim()) { setMessage('Set either commission (%) or commission per guest.'); return }
    onSaving(true)
    startTransition(async () => {
      try {
        const result = await setEventFeeTerms(eventId, term.saleKind, buyer.trim() === '' ? null : Number(buyer), commission.trim() === '' ? null : Number(commission), reason, perGuest.trim() === '' ? null : Math.round(Number(perGuest) * 100))
        if (!result.ok) { setMessage(result.message); return }
        onSaved(result.data)
        setMessage('Saved.')
      } catch { setMessage('Could not save fee terms. Please try again.') }
      finally { onSaving(false) }
    })
  }
  return <form onSubmit={save} className="grid gap-3 rounded-xl bg-white p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end" aria-label={`${label} fee terms`}>
    <div><h4 className="font-semibold">{label}</h4><p className="mt-1 text-xs text-[var(--tikkitte-ink-soft)]">Effective: {term.effectiveBuyerFeePercent}% buyer fee ({term.buyerFeeSource}), {term.commissionPerGuestCents != null ? `GHS ${term.commissionPerGuestCents / 100} per guest` : term.effectiveCommissionPercent == null ? 'unconfigured' : `${term.effectiveCommissionPercent}%`} commission ({term.commissionSource}).</p></div>
    <label className="block text-xs font-semibold">Buyer fee (%)<input type="number" min={0} max={15} step="0.01" value={buyer} onChange={e => setBuyer(e.target.value)} placeholder={`${term.inheritedBuyerFeePercent}% (${term.inheritedBuyerFeeSource})`} className="create-input mt-1 w-full" /><span className="mt-1 block text-[11px] font-normal text-[var(--tikkitte-ink-soft)]">Blank inherits {term.inheritedBuyerFeePercent}% from {term.inheritedBuyerFeeSource}.</span></label>
    <label className="block text-xs font-semibold">Commission (%)<input type="number" min={0} max={100} step="0.01" value={commission} onChange={e => setCommission(e.target.value)} placeholder={`${term.inheritedCommissionPercent ?? 'Not configured'} (${term.inheritedCommissionSource})`} className="create-input mt-1 w-full" /><span className="mt-1 block text-[11px] font-normal text-[var(--tikkitte-ink-soft)]">Blank inherits {term.inheritedCommissionPercent == null ? 'unconfigured terms' : `${term.inheritedCommissionPercent}%`} from {term.inheritedCommissionSource}.</span></label>
    {term.saleKind === 'table' && <label className="block text-xs font-semibold">Commission per guest (GHS)<input type="number" min={0} max={100000} step="0.01" value={perGuest} onChange={e => setPerGuest(e.target.value)} className="create-input mt-1 w-full" /><span className="mt-1 block text-[11px] font-normal">Use this or commission (%), never both.</span></label>}
    <button type="submit" disabled={pending || saving || !reason.trim()} className="create-focus min-h-11 rounded-full bg-[#191917] px-5 text-sm font-semibold text-white disabled:opacity-45">{pending ? 'Saving…' : `Save ${label.toLowerCase()}`}</button>
    {message && <p role="status" className="text-sm sm:col-span-4">{message}</p>}
  </form>
}
export default function FeeTermsPanel({ eventId, onSaved }: { eventId: string; onSaved: () => void }) {
  const [data, setData] = useState<EventFeeTerms | null>(null)
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let cancelled = false
    getEventFeeTerms(eventId).then(result => {
      if (cancelled) return
      if (result.ok) setData(result.data)
      else setError(result.message)
    }).catch(() => { if (!cancelled) setError('Could not load fee terms.') })
    return () => { cancelled = true }
  }, [eventId, attempt])
  if (error) return <div role="alert" className="mt-4"><p>{error}</p><button type="button" className="create-focus min-h-11 px-4" onClick={() => { setError(''); setAttempt(n => n + 1) }}>Try again</button></div>
  if (!data) return <p className="mt-4 text-sm" role="status">Loading fee terms…</p>
  return <section aria-label="Fee terms" className="mt-4 space-y-4 rounded-2xl border border-[var(--tikkitte-cream-border)] bg-[var(--tikkitte-cream)] p-4">
    <h3 className="font-semibold">Fee terms</h3>
    <p className="text-sm">Applies to orders placed after the change. Existing orders keep their fee.</p>
    <label className="block text-sm font-semibold">Reason for change <span className="text-red-700">*</span><textarea required maxLength={500} rows={2} value={reason} onChange={e => setReason(e.target.value)} className="create-input mt-1 w-full" /></label>
    {data.terms.map(term => <FeeRow key={term.saleKind} eventId={eventId} term={term} reason={reason} saving={saving} onSaving={setSaving} onSaved={next => { setData(next); onSaved() }} />)}
    <div><h4 className="text-sm font-semibold">Recent changes</h4>{data.log.length === 0 ? <p className="mt-2 text-sm">No fee terms changes recorded.</p> : <ul className="mt-2 space-y-2 text-xs">{data.log.map(entry => <li key={entry.id} className="rounded-xl bg-white p-3"><p className="font-semibold">{entry.sale_kind === 'ticket' ? 'Tickets' : 'Tables'}: buyer fee {entry.old_buyer_fee_percent ?? 'inherit'} → {entry.new_buyer_fee_percent ?? 'inherit'}; commission {entry.old_commission_per_guest_cents != null ? `GHS ${entry.old_commission_per_guest_cents / 100} per guest` : entry.old_commission_percent ?? 'inherit'} → {entry.new_commission_per_guest_cents != null ? `GHS ${entry.new_commission_per_guest_cents / 100} per guest` : entry.new_commission_percent ?? 'inherit'}</p><p className="mt-1">{entry.reason}</p><p className="mt-1 text-[var(--tikkitte-ink-soft)]">{new Date(entry.created_at).toLocaleString()} · {entry.changed_by}</p></li>)}</ul>}</div>
  </section>
}
