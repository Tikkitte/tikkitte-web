import { tableSalesClosed } from '@/lib/table-balance'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isValidUUID } from '@/lib/validation'
import { getFloorPlanVenue } from '@/lib/floor-plan-venues'
import type { Event, TablePackage } from '@/lib/types'
import FloorPlanPicker from './FloorPlanPicker'
import { serviceFeeBpsFromPercent } from '@/lib/checkout-pricing'
import { eventHasEnded } from '@/lib/event-dates'

export default async function TablesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: event } = await supabase
    .from('event')
    .select('id, slug, name, date, end_date, published, cancelled, floor_plan_venue, table_deposit_counts_toward_min_spend, table_balance_due_by, table_balance_window_hours, table_balance_payee, table_balance_instagram')
    .eq(isValidUUID(id) ? 'id' : 'slug', id)
    .eq('published', true)
    .eq('cancelled', false)
    .maybeSingle()

  const venue = getFloorPlanVenue(event?.floor_plan_venue)
  if (!event || !venue || eventHasEnded(event.date, event.end_date) || tableSalesClosed(event)) notFound()

  const [{ data: packages, error }, fee] = await Promise.all([
    supabase.rpc('get_public_event_tables', { p_event_id: event.id }),
    supabase.rpc('get_event_buyer_fee_percent', { p_event_id: event.id, p_sale_kind: 'table' }),
  ])
  if (error || !packages?.length) notFound()
  if (fee.error) throw new Error('Could not load table checkout pricing.')

  return (
    <FloorPlanPicker
      balanceEvent={event}
      venue={venue.key}
      eventId={event.id}
      eventSlug={event.slug ?? event.id}
      eventName={(event as Pick<Event, 'name'>).name}
      initialPackages={packages as TablePackage[]}
      initialDepositCountsTowardMinSpend={event.table_deposit_counts_toward_min_spend}
      initialServiceFeeBps={serviceFeeBpsFromPercent(fee.data)}
    />
  )
}

