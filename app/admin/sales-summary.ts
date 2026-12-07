import type { createClient } from '@/lib/supabase/server'

export type EventSales = {
  organizerId: string | null
  published: boolean
  ticketsSold: number
  revenueCents: number
  commissionCents: number
}

// Per-event sales totals for sorting the admin lists. A failure is logged and
// returns null so the page still loads without sales figures.
export async function loadEventSales(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Map<string, EventSales> | null> {
  const { data, error } = await supabase.rpc('admin_get_event_sales_summary')
  if (error) {
    console.error('[admin] failed to load event sales:', error.message)
    return null
  }
  const rows: Record<string, unknown>[] = Array.isArray(data) ? data : []
  return new Map(rows.map(row => [String(row.eventId), {
    organizerId: typeof row.organizerId === 'string' ? row.organizerId : null,
    published: row.published === true,
    ticketsSold: Number(row.ticketsSold) || 0,
    revenueCents: Number(row.revenueCents) || 0,
    commissionCents: Number(row.commissionCents) || 0,
  }]))
}

export function formatGhs(cents: number) {
  return `GHS ${Math.round(cents / 100).toLocaleString()}`
}
