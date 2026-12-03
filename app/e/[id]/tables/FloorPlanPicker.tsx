'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { formatGhs } from '@/lib/aria-tables'
import { type FloorPlanVenueKey } from '@/lib/floor-plan-venues'
import FloorPlanSvg, { UNAVAILABLE_TABLE_FILL, type TableStyle } from '@/components/floor-plans/FloorPlanSvg'
import type { TablePackage } from '@/lib/types'
import TableCheckout from './TableCheckout'
import { balanceMoney, balanceTerms, type BalanceEvent } from '@/lib/table-balance'
import { serviceFeeBpsFromPercent } from '@/lib/checkout-pricing'

import { Card, CardBody, Eyebrow, SectionHeading } from 'tikkitte-ui'
import styles from './booking.module.css'

type Props = {
  balanceEvent?: BalanceEvent
  venue: FloorPlanVenueKey
  eventId: string
  eventSlug: string
  eventName: string
  initialPackages: TablePackage[]
  initialDepositCountsTowardMinSpend: boolean
  initialServiceFeeBps: number
}

function normalizePackages(packages: TablePackage[]) {
  return packages.map((table) => ({
    ...table,
    guest_capacity: Number(table.guest_capacity),
    min_spend: Number(table.min_spend),
    deposit: Number(table.deposit),
    bottles: table.bottles ?? [],
  }))
}

export default function FloorPlanPicker({ balanceEvent: initialBalanceEvent = {}, venue: venueKey, eventId, eventSlug, eventName, initialPackages, initialDepositCountsTowardMinSpend, initialServiceFeeBps }: Props) {
  const [balanceEvent, setBalanceEvent] = useState(initialBalanceEvent)
  const [packages, setPackages] = useState(() => normalizePackages(initialPackages))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null)
  const [refreshError, setRefreshError] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [depositCounts, setDepositCounts] = useState(initialDepositCountsTowardMinSpend)
  const [serviceFeeBps, setServiceFeeBps] = useState(initialServiceFeeBps)

  const packageByCode = useMemo(
    () => new Map(packages.map((table) => [table.table_code, table])),
    [packages],
  )
  const selected = packages.find((table) => table.id === selectedId) ?? null

  const updateSelection = useCallback((id: string | null) => {
    selectedIdRef.current = id
    setSelectedId(id)
  }, [])

  const refresh = useCallback(async () => {
    const supabase = createClient()
    const [{ data, error }, terms, fee] = await Promise.all([
      supabase.rpc('get_public_event_tables', { p_event_id: eventId }),
      supabase.from('event').select('table_deposit_counts_toward_min_spend, table_balance_due_by, table_balance_window_hours, table_balance_payee, table_balance_instagram').eq('id', eventId).maybeSingle(),
      supabase.rpc('get_event_buyer_fee_percent', { p_event_id: eventId, p_sale_kind: 'table' }),
    ])
    if (error || !data || terms.error || !terms.data || fee.error) {
      setRefreshError(true)
      return
    }
    const next = normalizePackages(data as TablePackage[])
    setPackages(next)
    setBalanceEvent(terms.data)
    setDepositCounts(terms.data.table_deposit_counts_toward_min_spend)
    setServiceFeeBps(serviceFeeBpsFromPercent(fee.data))
    setRefreshError(false)
    const currentTable = next.find((table) => table.id === selectedIdRef.current)
    if (selectedIdRef.current && (!currentTable?.enabled || currentTable.reservation_status !== 'available')) {
      updateSelection(null)
      setSelectionNotice('This table is no longer available. Please choose another.')
    }
  }, [eventId, updateSelection])

  useEffect(() => {
    if (checkoutLoading) return
    const interval = window.setInterval(refresh, 15_000)
    return () => window.clearInterval(interval)
  }, [refresh, checkoutLoading])

  const selectTable = (table: TablePackage | undefined) => {
    if (checkoutLoading || !table?.enabled || table.reservation_status !== 'available') return
    setSelectionNotice(null)
    updateSelection(table.id)
  }

  const money = (amount: number) => balanceEvent.table_balance_due_by ? balanceMoney(Math.round(amount * 100)) : formatGhs(amount)

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link href={`/e/${eventSlug}`} className={styles.back}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Back to event
        </Link>
        <SectionHeading className={styles.heading} title={eventName} description="Choose an available table, review its package, and pay the deposit." />
        <div className={styles.grid}>
          <Card><CardBody className={styles.mapBody}>
            <FloorPlanSvg
              venue={venueKey}
              packages={packages}
              selectedCode={selected?.table_code ?? null}
              onSelect={(code) => selectTable(packageByCode.get(code))}
              isSelectable={(table) => !checkoutLoading && !!table?.enabled && table.reservation_status === 'available'}
              theme="buyer"
              accentColor="var(--tikkitte-blue)"
              getTableStyle={(table, isSelected): TableStyle => {
                const available = !!table?.enabled && table.reservation_status === 'available'
                return {
                  fill: isSelected ? 'var(--tikkitte-blue)' : available ? 'var(--tikkitte-white)' : UNAVAILABLE_TABLE_FILL,
                  fillOpacity: 1,
                  stroke: isSelected ? 'var(--tikkitte-blue)' : available ? 'var(--tikkitte-blue-tint)' : 'var(--tikkitte-cream-border)',
                  strokeOpacity: 1,
                }
              }}
            />
            <div className={styles.legend}>
              <span><i className={styles.swatch} />Available</span>
              <span><i className={`${styles.swatch} ${styles.selected}`} />Selected</span>
              <span><i className={`${styles.swatch} ${styles.reserved}`} />Reserved</span>
            </div>
          </CardBody></Card>
          <Card><CardBody className={styles.panelBody}>
            {selectionNotice && <p role="alert" className="mb-4 text-sm text-red-600">{selectionNotice}</p>}
            {refreshError && <p role="alert" className="mb-4 text-xs text-amber-700">Live availability could not refresh. Please try again shortly.</p>}
            {selected ? (
              <TableCheckout terms={balanceTerms(balanceEvent, selected)} key={selected.id} eventId={eventId} eventSlug={eventSlug} table={selected} depositCountsTowardMinSpend={depositCounts} serviceFeeBps={serviceFeeBps} onUnavailable={refresh} onLoadingChange={setCheckoutLoading}
                packageDetails={
                  <section className={styles.package} aria-label="Table package">
                    <div className={styles.packageHeader}>
                      <div><Eyebrow>Table {selected.table_code}</Eyebrow><h2 className={styles.tier}>{selected.tier_name}</h2></div>
                      <button type="button" disabled={checkoutLoading} onClick={() => updateSelection(null)} className={styles.close} aria-label="Clear table selection">
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                      </button>
                    </div>
                    <div>
                      <dl className={styles.rows}>
                        <div><dt>Admission</dt><dd>One QR admits {selected.guest_capacity}</dd></div>
                        <div><dt>{balanceEvent.table_balance_due_by ? 'Full table price' : 'Minimum spend'}</dt><dd>{money(selected.min_spend)}</dd></div>
                        <div><dt>{balanceEvent.table_balance_due_by ? `Deposit today (${Math.round(selected.deposit / selected.min_spend * 100)}%)` : 'Deposit due now'}</dt><dd className={styles.blue}>{money(selected.deposit)}</dd></div>
                        <div><dt>{balanceEvent.table_balance_due_by ? `Balance to ${balanceEvent.table_balance_payee}` : 'Minimum due at venue'}</dt><dd>{money(balanceEvent.table_balance_due_by || depositCounts ? Math.max(0, selected.min_spend - selected.deposit) : selected.min_spend)}</dd></div>
                      </dl>
                      <p className={styles.note}>{balanceEvent.table_balance_due_by ? 'No cash on the day.' : depositCounts ? 'Your deposit counts toward the minimum spend.' : 'Your deposit is separate from the minimum spend.'}</p>
                    </div>
                    {selected.bottles.length > 0 && <div className={styles.includes}>
                      <h3>{balanceEvent.table_balance_due_by ? 'Package includes' : 'Bottle package'}</h3>
                      <ul>{selected.bottles.map((bottle, index) => {
                        const quantity = bottle.match(/^(\d+)\s*(?:[×x]\s*)?(.+)$/)
                        return <li key={`${bottle}-${index}`}><span className={styles.quantity}>{quantity ? `${quantity[1]}×` : ''}</span><span>{quantity ? quantity[2] : bottle}</span></li>
                      })}</ul>
                    </div>}
                  </section>
                }
              />
            ) : (
              <div className={styles.empty}>
                <h2>Choose a table</h2>
                <p>Tap any available table on the floor plan to see its package and deposit.</p>
              </div>
            )}
          </CardBody></Card>
        </div>
      </div>
    </div>
  )
}
