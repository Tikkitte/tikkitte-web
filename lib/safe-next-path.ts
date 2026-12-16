export function safeNextPath(next: string | null, fallback = '/dashboard'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('://') || next.includes('\\') || /[\u0000-\u001f\u007f]/.test(next)) return fallback
  return next
}
