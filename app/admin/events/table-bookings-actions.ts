'use server'

import { createClient } from '@/lib/supabase/server'
import type { BookingAction, TableBookingsData } from '@/components/TableBookings'
import { isValidUUID, isValidReference } from '@/lib/validation'
async function adminClient() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw new Error('Not authorized')
  const { data, error } = await client.from('admin_user').select('user_id').eq('user_id', user.id).maybeSingle()
  if (error || !data) throw new Error('Not authorized')
  return client
}
export async function loadTableBookings(eventId: string): Promise<{ data?: TableBookingsData; error?: string }> {
  if (typeof eventId !== 'string' || !eventId || eventId.length > 200) return { error: 'Invalid event.' }
  try {
    const client = await adminClient()
    const { data, error } = await client.rpc('get_event_table_bookings', { p_event_id: eventId })
    return error ? { error: 'Could not load table bookings.' } : { data: data as TableBookingsData }
  } catch { return { error: 'Could not load table bookings.' } }
}
export async function changeTableBooking(packageId: string, reference: string, action: BookingAction): Promise<{ error?: string }> {
  if (!isValidUUID(packageId) || !isValidReference(reference) || !['balance_paid', 'balance_unpaid', 'released'].includes(action)) return { error: 'Invalid booking action.' }
  try {
    const client = await adminClient()
    const { error } = await client.rpc(action === 'released' ? 'release_table_reservation' : 'set_table_balance_paid', {
      p_package_id: packageId, p_payment_reference: reference, ...(action === 'released' ? {} : { p_paid: action === 'balance_paid' }),
    })
    return error ? { error: error.message.includes('ERR_STALE_BOOKING') ? 'This booking changed. Refresh to see the latest.' : 'Could not change this booking. Refresh to check its current status.' } : {}
  } catch { return { error: 'Could not change this booking.' } }
}
