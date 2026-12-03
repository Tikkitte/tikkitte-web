export type OrganizerProfile = {
  id: string
  display_name: string
  email: string
  approved: boolean
  logo_url: string | null
  bio: string | null
  slug: string | null
  created_at: string
}

export type AdminUser = {
  user_id: string
  created_at: string
}

export type Event = {
  id: string
  name: string
  slug: string | null
  date: string
  time: string
  description: string | null
  venue: string | null
  maps_link: string | null
  floor_plan_venue: 'aria' | 'enzo' | null
  aria_tables_live: boolean
  table_deposit_counts_toward_min_spend: boolean
  table_balance_due_by?: string | null
  table_balance_window_hours?: number | null
  table_balance_payee?: string | null
  table_balance_instagram?: string | null
  image: string[] | null
  cancellation_requested_at: string | null
  cancelled: boolean
  organizer_id: string | null
  preview_images: string[] | null
  preview_videos: string[] | null
  /** Legacy null-only column. Scanner credentials are private. */
  scanner_pin: null
  published: boolean
  listed: boolean
  presale_max_per_email: number
  ever_published: boolean
  end_date: string | null
  end_time: string | null
  last_alert_sent_at: string | null
}

export type Ticket = {
  id: string
  event_id: string
  type: number
  label: string
  description: string | null
  price: number
  total_quantity: number | null
  purchased_quantity: number
  available_quantity: number | null
  min_per_order: number
  max_per_order: number | null
  sale_start_date: string | null
  sale_start_time: string | null
  sale_end_date: string | null
  sale_end_time: string | null
  is_table_ticket: boolean
  presale_only: boolean
}

export type TablePackage = {
  id: string
  event_id: string
  ticket_type_id?: string
  table_code: string
  table_kind: 'section' | 'floor' | 'round'
  tier_name: string
  guest_capacity: number
  min_spend: number
  deposit: number
  bottles: string[]
  enabled: boolean
  reservation_status: 'available' | 'awaiting_payment' | 'booked'
  held?: boolean
  balance_paid_at?: string | null
  created_at?: string
  updated_at?: string
}

export type UserTicket = {
  id: string
  user_id: string
  event_id: string
  ticket_type_id: string
  quantity: number
  payment_reference: string
  used: boolean
  scanned_at: string | null
  scanned_by: string | null
}

export type EventWithTickets = Event & {
  tickets: Ticket[]
}

export type Payment = {
  provider: string
  id: string
  reference: string
  user_id: string
  event_id: string
  status: string
  amount: number
  // Tikkitte's service fee, included in amount. Never organizer revenue.
  service_fee_cents?: number | null
  ticket_type_id: string
  quantity: number
  paid_at: string | null
  metadata: Record<string, unknown> | null
  refund_status: 'pending' | 'success' | 'failed' | null
  refund_reference: string | null
  refunded_at: string | null
  refund_error: string | null
}

export type SalesRow = {
  ticket: Ticket
  sold: number
  revenue: number
}

export type PromoCode = {
  id: string
  event_id: string
  code: string
  discount_type: 'percent' | 'fixed'
  discount_value: number
  max_uses: number | null
  uses_count: number
  ticket_type_id: string | null
  active: boolean
  created_at: string
}

export type ComplimentaryTicket = {
  id: string
  event_id: string
  ticket_type_id: string
  recipient_name: string
  recipient_email: string
  quantity: number
  sent_at: string
  note: string | null
}

export type PaymentAttribution = {
  payment_reference: string
  tracking_link_id: string
  event_id: string
  created_at: string
}

export type TrackingLink = {
  id: string
  event_id: string
  organizer_id: string
  name: string
  slug: string
  clicks: number
  created_at: string
}

export type EventPayoutTerms = {
  event_id: string
  platform_fee_percent: number
}

export type EventOutstandingPayout = {
  outstanding_gross_cents: number
  fee_percent: number | null
  fee_cents: number
  unconsumed_adjustments_cents: number
  net_cents: number
  partial_paid_cents: number
  partial_pending_cents: number
}

export type EventFinancials = {
  grossCents: number
  // Customer service fees on successful payments. Tikkitte revenue, not in grossCents.
  serviceFeeCents?: number
  commissionCents: number
  feeTerms: EventFeeTerms
  currentFeePercent: number | null
  statusBreakdown: Array<{ status: string; count: number; amountCents: number }>
  ticketQuantities: Array<{ ticketId: string; label: string; checkoutQuantity: number; compQuantity: number }>
  promoDiscountCents: number
  promoCodeCount: number
  promoCodes: Array<{ id: string; code: string; active: boolean | null; redemptions: number; discountCents: number }>
  compIssuanceCount: number
  compTicketQuantity: number
  compIssuances: Array<{ id: string; recipientName: string; ticketLabel: string; quantity: number; note: string | null; sentAt: string }>
  feeChangeCount: number
  feeChanges: Array<{ id: string; oldFeePercent: number | null; newFeePercent: number; changedBy: string; reason: string | null; createdAt: string }>
}

export type Payout = {
  kind: 'settlement' | 'partial'
  balance_at_request_cents: number | null
  id: string
  organizer_id: string
  event_id: string | null
  payout_account_id: string | null
  amount: number
  gross_amount_cents: number | null
  fee_percent_applied: number | null
  fee_amount_cents: number | null
  status: 'pending' | 'paid' | 'cancelled' | 'rejected'
  status_reason: string | null
  legacy_unattributed: boolean
  paid_at: string | null
  note: string | null
  created_at: string
}

export type PayoutAccount = {
  id: string
  organizer_id: string
  method: 'mobile_money' | 'bank_transfer'
  provider: string
  account_number: string
  account_name: string
  branch: string | null
  is_primary: boolean
  created_at: string | null
}

export type SaleKind = 'ticket' | 'table'
export type FeeTerm = {
  saleKind: SaleKind
  buyerFeePercent: number | null
  commissionPercent: number | null
  commissionPerGuestCents?: number | null
  effectiveBuyerFeePercent: number
  effectiveCommissionPercent: number | null
  buyerFeeSource: string
  commissionSource: string
  inheritedBuyerFeePercent: number
  inheritedBuyerFeeSource: string
  inheritedCommissionPercent: number | null
  inheritedCommissionSource: string
}
export type EventFeeTerms = {
  terms: FeeTerm[]
  log: Array<{
    id: string; sale_kind: SaleKind; old_buyer_fee_percent: number | null; new_buyer_fee_percent: number | null
    old_commission_percent: number | null; new_commission_percent: number | null
    old_commission_per_guest_cents?: number | null; new_commission_per_guest_cents?: number | null
    changed_by: string; reason: string; created_at: string
  }>
}
