export type EventPresale = {
  listed: boolean
  slug: string | null
  maxPerEmail: number
  tickets: { id: string; label: string; price: number; presaleOnly: boolean; saleStartDate: string | null; saleEndDate: string | null }[]
  entryCount: number
  usedCount: number
  pendingCount: number
  invitedCount: number
  inviteFailedCount: number
  published: boolean
  cancelled: boolean
  // Custom invite email wording; null when the default email is used.
  inviteSubject: string | null
  inviteMessage: string | null
}
export type PresaleEntry = {
  email: string
  status: 'available' | 'pending' | 'used'
  reference: string | null
  quantity: number | null
  paidAt: string | null
  invitedAt: string | null
  inviteError: string | null
}
export type PresaleImport = { added: number; alreadyListed: number; invalidCount: number; invalid: string[] }
export type PresaleSettings = { listed: boolean; maxPerEmail: number; presaleTicketIds: string[] }
