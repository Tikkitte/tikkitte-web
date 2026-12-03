export type BalanceTerms = {
  due_by: string;
  window_hours: number;
  payee: string;
  instagram: string;
  balance_cents: number;
};
export type BalanceEvent = {
  table_balance_due_by?: string | null;
  table_balance_window_hours?: number | null;
  table_balance_payee?: string | null;
  table_balance_instagram?: string | null;
};
export function balanceTerms(event: BalanceEvent, table: { min_spend: number | string; deposit: number | string }): BalanceTerms | null {
  if (!event.table_balance_due_by) return null;
  return { due_by: event.table_balance_due_by, window_hours: Number(event.table_balance_window_hours),
    payee: event.table_balance_payee!, instagram: event.table_balance_instagram!,
    balance_cents: Math.round((Number(table.min_spend) - Number(table.deposit)) * 100) };
}
export function sameBalanceTerms(a?: BalanceTerms | null, b?: BalanceTerms | null): boolean {
  if (!a || !b) return !a && !b;
  return Date.parse(a.due_by) === Date.parse(b.due_by) && a.window_hours === b.window_hours &&
    a.payee === b.payee && a.instagram === b.instagram && a.balance_cents === b.balance_cents;
}
export function balanceDeadline(paidAt: string | number, terms: BalanceTerms): string {
  const paid = typeof paidAt === 'number' ? paidAt : Date.parse(paidAt);
  return new Date(Math.min(paid + terms.window_hours * 3600000, Date.parse(terms.due_by))).toISOString();
}
export function tableSalesClosed(event: BalanceEvent, now = Date.now()): boolean {
  return !!event.table_balance_due_by && now >= Date.parse(event.table_balance_due_by);
}
export function shortTableReference(reference: string): string {
  return /^TBL-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference)
    ? `TBL-${reference.slice(4, 12).toUpperCase()}` : reference;
}
export function normalizeInstagram(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let handle = input.trim();
  if (!handle) return null;
  if (/^(https?:\/\/)?(www\.)?instagram\.com\//i.test(handle)) {
    try {
      const url = new URL(/^https?:\/\//i.test(handle) ? handle : `https://${handle}`);
      if (!['instagram.com', 'www.instagram.com'].includes(url.hostname.toLowerCase())) return null;
      if (!/^\/[^/]+\/?$/.test(url.pathname)) return null;
      handle = url.pathname.replace(/^\//, '').replace(/\/$/, '');
    } catch { return null; }
  }
  handle = handle.replace(/^@/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
}
export function formatBalanceDate(value: string): string {
  const date = new Date(value);
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  const time = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
  // ICU versions differ on the space before AM/PM. Keep dispute evidence identical across runtimes.
  return `${day}, ${time} GMT`.replace(/[\u00a0\u202f]/g, ' ');
}
export function balanceMoney(cents: number): string {
  return `GHS ${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}
export function balanceTermsList(terms: BalanceTerms): string[] {
  return [
    `Pay the ${balanceMoney(terms.balance_cents)} balance directly to ${terms.payee} within ${terms.window_hours} hours of this payment, and no later than ${formatBalanceDate(terms.due_by)}.`,
    'No cash is accepted on the day.',
    `If I miss the deadline, ${terms.payee} may release my table and keep my deposit.`,
    'All purchases are final and non-refundable. I waive any right to dispute this charge on the basis of refund eligibility.',
  ];
}
export function balanceAcknowledgement(terms: BalanceTerms): string {
  return `I agree to these terms: ${balanceTermsList(terms).join(' ')}`;
}
export function balanceMessage(input: { reference: string; tier: string; code: string; nickname: string; terms: BalanceTerms }): string {
  return `Hi ${input.terms.payee}, I'd like to pay the balance for my table.\nBooking: ${shortTableReference(input.reference)}\nPackage: ${input.tier} (table ${input.code})\nTable nickname: ${input.nickname}\nBalance: ${balanceMoney(input.terms.balance_cents)}`;
}
export function validateBalanceCheckout(body: { table_nickname?: unknown; accept_terms?: unknown; instagram?: unknown }): { code: string; message: string } | null {
  if (typeof body.table_nickname !== 'string' || !body.table_nickname.trim() || body.table_nickname.trim().length > 40 || /[\u0000-\u001f\u007f-\u009f]/.test(body.table_nickname)) {
    return { code: 'ERR_NICKNAME_REQUIRED', message: 'Enter a table nickname of 1 to 40 characters.' };
  }
  if (body.accept_terms !== true) return { code: 'ERR_TERMS_REQUIRED', message: 'Accept the table payment terms to continue.' };
  if (body.instagram != null && body.instagram !== '' && (typeof body.instagram !== 'string' || (body.instagram.trim() && !normalizeInstagram(body.instagram)))) {
    return { code: 'ERR_INVALID_INSTAGRAM', message: 'Enter a valid Instagram handle.' };
  }
  return null;
}
