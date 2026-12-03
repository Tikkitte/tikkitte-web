'use client'

import TableBookings from '@/components/TableBookings'
import { loadTableBookings, changeTableBooking } from './table-bookings-actions'
const actions = { load: loadTableBookings, mutate: changeTableBooking }
export default function TableBookingsPanel({ eventId, cap, payee }: { eventId: string; cap: string; payee?: string }) {
  return <TableBookings eventId={eventId} cap={cap} payee={payee} actions={actions} />
}
