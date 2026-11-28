// An event is over from 02:00 UTC (Ghana time, no daylight saving) the day
// after it ends, so a night that runs past midnight still counts as that
// night. Same cutoff as the upcoming-events list (lib/events.ts) and the
// table checkout checks in the payment functions and claim_table_for_payment.
export function eventHasEnded(
  date: string | null | undefined,
  endDate?: string | null,
  now: Date = new Date(),
): boolean {
  const lastDay = endDate || date
  if (!lastDay) return false
  const cutoff = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString().slice(0, 10)
  return lastDay.slice(0, 10) < cutoff
}
