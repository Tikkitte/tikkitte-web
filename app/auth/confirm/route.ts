import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from '@/lib/safe-next-path'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  if (searchParams.get('type') === 'recovery' && tokenHash) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash })
    if (!error) {
      return NextResponse.redirect(new URL(safeNextPath(searchParams.get('next'), '/reset-password'), origin))
    }
  }
  return NextResponse.redirect(new URL('/forgot-password?error=expired', origin))
}
