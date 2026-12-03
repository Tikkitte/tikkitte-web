'use client'

import { useId, type ComponentType } from 'react'
import { ARIA_ACCENT } from '@/lib/aria-tables'
import { getFloorPlanVenue, type FloorPlanVenueKey } from '@/lib/floor-plan-venues'
import type { TablePackage } from '@/lib/types'
import styles from './floor-plan.module.css'
import AriaBackdrop from './AriaBackdrop'
import EnzoBackdrop from './EnzoBackdrop'
import { FLOOR_PLAN_THEMES, type BackdropProps, type FloorPlanTheme } from './theme'

/** Hatched fill for tables guests can't pick. */
export const UNAVAILABLE_TABLE_FILL = 'url(#floor-plan-unavailable)'

const BACKDROPS: Record<FloorPlanVenueKey, ComponentType<BackdropProps>> = {
  aria: AriaBackdrop,
  enzo: EnzoBackdrop,
}

export type TableStyle = {
  fill: string
  fillOpacity: number
  stroke: string
  strokeOpacity: number
}

function tableStateLabel(table: TablePackage | undefined, disabledLabel = 'Disabled'): string {
  if (!table) return 'Unavailable'
  if (!table.enabled) return table.held ? 'Not for sale' : disabledLabel
  if (table.reservation_status === 'awaiting_payment') return 'Payment in progress'
  if (table.reservation_status === 'booked') return 'Booked'
  return 'Available'
}

type Props = {
  venue: FloorPlanVenueKey
  packages: TablePackage[]
  selectedCode?: string | null
  onSelect?: (code: string) => void
  isSelectable?: (table: TablePackage | undefined) => boolean
  getTableStyle: (table: TablePackage | undefined, isSelected: boolean) => TableStyle
  className?: string
  theme?: FloorPlanTheme
  accentColor?: string
  disabledLabel?: string
  labelSize?: number
}

export default function FloorPlanSvg({
  venue: venueKey,
  packages,
  selectedCode = null,
  onSelect,
  isSelectable,
  getTableStyle,
  className,
  theme = 'dark',
  accentColor,
  disabledLabel,
  labelSize,
}: Props) {
  const patternId = useId().replace(/:/g, '')
  const buyer = theme === 'buyer'
  const venue = getFloorPlanVenue(venueKey)
  if (!venue) return null

  const Backdrop = BACKDROPS[venue.key]
  const packageByCode = new Map(packages.map((table) => [table.table_code, table]))
  const accent = accentColor ?? ARIA_ACCENT
  const t = FLOOR_PLAN_THEMES[theme]

  return (
    <svg
      viewBox={`0 0 ${venue.canvas.width} ${venue.canvas.height}`}
      className={className ?? 'h-auto w-full'}
      role={onSelect ? 'group' : 'img'}
      aria-label={`${venue.name} table layout`}
    >
      <defs>
        <pattern id={buyer ? patternId : "floor-plan-unavailable"} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          {buyer && <rect width="8" height="8" fill="var(--tikkitte-cream)" />}
          <line x1="0" y1="0" x2="0" y2="8" stroke={buyer ? 'var(--tikkitte-cream-border)' : t.backdrop} strokeOpacity={buyer ? 1 : theme === 'dark' ? 0.1 : 0.12} strokeWidth={buyer ? 1.5 : 4} />
        </pattern>
      </defs>

      <Backdrop t={t} accent={accent} />

      {venue.tables.map((geometry) => {
        const table = packageByCode.get(geometry.table_code)
        // Geometry entries only render when this event actually has a
        // matching package, so different events can use different subsets
        // of a venue's geometry catalog (e.g. a one-off custom layout)
        // without phantom or overlapping shapes for codes they don't use.
        if (!table) return null
        const isSelected = geometry.table_code === selectedCode
        const selectable = onSelect ? (isSelectable ? isSelectable(table) : true) : false
        const isRound = geometry.table_kind === 'round'
        const { fill: requestedFill, fillOpacity, stroke, strokeOpacity } = getTableStyle(table, isSelected)
        const fill = buyer && requestedFill === UNAVAILABLE_TABLE_FILL ? `url(#${patternId})` : requestedFill
        const available = table.enabled && table.reservation_status === 'available'
        const thickness = Math.min(geometry.width, geometry.height) * 0.48
        const shapeProps = { fill, fillOpacity, stroke, strokeOpacity, strokeWidth: buyer ? 1.5 : isSelected ? 2.5 : 1.5 }

        return (
          <g
            key={geometry.table_code}
            role={onSelect ? 'button' : undefined}
            tabIndex={selectable ? 0 : undefined}
            aria-label={buyer ? `Table ${geometry.table_code}${available ? '' : ', reserved'}` : `${geometry.table_code}, ${tableStateLabel(table, disabledLabel)}`}
            aria-pressed={onSelect ? isSelected : undefined}
            aria-disabled={onSelect ? !selectable : undefined}
            onClick={selectable ? () => onSelect?.(geometry.table_code) : undefined}
            onKeyDown={
              selectable
                ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelect?.(geometry.table_code)
                    }
                  }
                : undefined
            }
            className={buyer ? `${styles.table} ${available ? styles.available : ''} ${selectable ? styles.selectable : ''}` : selectable ? 'cursor-pointer outline-none' : undefined}
          >
            <rect x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} fill="transparent" pointerEvents="all" />
            {geometry.outline === 'l' ? (
              <path className={styles.shape} d={`M${geometry.x},${geometry.y} h${thickness} v${geometry.height - thickness} h${geometry.width - thickness} v${thickness} h-${geometry.width} Z`} {...shapeProps} strokeLinejoin="round" />
            ) : isRound ? (
              <circle className={styles.shape} cx={geometry.x + geometry.width / 2} cy={geometry.y + geometry.height / 2} r={Math.min(geometry.width, geometry.height) / 2} {...shapeProps} />
            ) : (
              <rect className={styles.shape} x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} rx={geometry.table_kind === 'section' ? 6 : 3} {...shapeProps} strokeDasharray={geometry.table_kind === 'section' && !(buyer && isSelected) ? '6 4' : undefined} />
            )}
            <text pointerEvents="none" x={geometry.x + geometry.width / 2} y={geometry.outline === 'l' ? geometry.y + geometry.height - thickness / 2 : geometry.y + geometry.height / 2 + (buyer ? 0 : 4)} dy={buyer || geometry.outline === 'l' ? '.35em' : undefined} textAnchor="middle" fontSize={labelSize ?? (buyer && venueKey === 'enzo' ? 23 : geometry.width < 55 ? 10 : 12)} fontWeight="700" letterSpacing={buyer ? 0 : 1} fill={isSelected ? t.selectedLabel : buyer && !available ? 'var(--tikkitte-ink-faint)' : t.label} fillOpacity={buyer ? 1 : 0.9}>{geometry.table_code}</text>
          </g>
        )
      })}
    </svg>
  )
}
