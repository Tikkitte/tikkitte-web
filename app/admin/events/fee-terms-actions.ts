'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { EventFeeTerms, SaleKind } from '@/lib/types'

type Result = { ok: true; data: EventFeeTerms } | { ok: false; message: string }
function validEventId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 200
}
function validPercent(value: unknown, max: number): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max && Math.abs(value * 100 - Math.round(value * 100)) < 1e-9)
}
async function adminClient() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return null
  const { data, error } = await client.from('admin_user').select('user_id').eq('user_id', user.id).maybeSingle()
  return !error && data ? client : null
}
export async function getEventFeeTerms(eventId: string): Promise<Result> {
  if (!validEventId(eventId)) return { ok: false, message: 'Invalid event.' }
  try {
    const client = await adminClient()
    if (!client) return { ok: false, message: 'Not authorized.' }
    const { data, error } = await client.rpc('admin_get_event_fee_terms', { p_event_id: eventId.trim() })
    return error || !data ? { ok: false, message: 'Could not load fee terms.' } : { ok: true, data: data as EventFeeTerms }
  } catch { return { ok: false, message: 'Could not load fee terms.' } }
}
export async function setEventFeeTerms(eventId: string, saleKind: SaleKind, buyerFee: number | null, commission: number | null, reason: string, perGuest: number | null = null): Promise<Result> {
  if (!validEventId(eventId) || (saleKind !== 'ticket' && saleKind !== 'table')) return { ok: false, message: 'Invalid event or sale kind.' }
  if (!validPercent(buyerFee, 15)) return { ok: false, message: 'Buyer fee must be between 0 and 15%, in steps of 0.01.' }
  if (!validPercent(commission, 100)) return { ok: false, message: 'Commission must be between 0 and 100%, in steps of 0.01.' }
  if (perGuest !== null && (saleKind !== 'table' || !Number.isSafeInteger(perGuest) || perGuest < 0 || perGuest > 10000000 || commission !== null)) return { ok: false, message: 'Set either commission (%) or a per-guest commission up to GHS 100,000.' }
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) return { ok: false, message: 'Add a reason of 1 to 500 characters.' }
  try {
    const client = await adminClient()
    if (!client) return { ok: false, message: 'Not authorized.' }
    const { error } = await client.rpc('admin_set_event_fee_terms', { p_event_id: eventId.trim(), p_sale_kind: saleKind,
      p_buyer_fee_percent: buyerFee, p_commission_percent: commission, p_reason: reason.trim(), p_commission_per_guest_cents: perGuest })
    if (error) return { ok: false, message: 'Could not save fee terms.' }
    revalidatePath('/admin/events')
    revalidatePath(`/dashboard/events/${eventId.trim()}`)
    revalidatePath('/dashboard')
    updateTag('event-core')
    const { data, error: readError } = await client.rpc('admin_get_event_fee_terms', { p_event_id: eventId.trim() })
    if (readError || !data) return { ok: false, message: 'Terms were saved. Reload to see the updated values.' }
    return { ok: true, data: data as EventFeeTerms }
  } catch { return { ok: false, message: 'Could not save fee terms. Reload to check the current values.' } }
}
