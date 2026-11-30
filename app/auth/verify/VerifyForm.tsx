'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from 'tikkitte-ui'
import { ensureOrganizerProfile } from '@/lib/organizer-profile'
import { AuthCardFooter, FormError, authLinkClass } from '@/components/dashboard/AuthFormParts'

const RESEND_SECONDS = 30

export default function VerifyForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams.get('email') ?? ''

  const [digits, setDigits] = useState<string[]>(Array(6).fill(''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [countdown, setCountdown] = useState(RESEND_SECONDS)
  const [resending, setResending] = useState(false)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  useEffect(() => {
    if (countdown <= 0) return
    const t = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [countdown])

  const verify = useCallback(async (code: string) => {
    if (code.length < 6) return
    setError(null)
    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' })

    let user = data.user
    // If OTP failed, check if user is already confirmed (token already consumed)
    if (error) {
      const { data: { user: confirmedUser } } = await supabase.auth.getUser()
      if (!confirmedUser) {
        setLoading(false)
        setError(error.message)
        return
      }
      user = confirmedUser
    }

    // Create organizer profile (pending approval). With no name on the
    // account, the pending page asks for one and creates the profile there.
    const displayName = String(user?.user_metadata?.display_name ?? '').trim()
    if (user && displayName) {
      const { error: profileError } = await ensureOrganizerProfile(supabase, {
        id: user.id,
        displayName,
        email: user.email ?? email,
      })
      if (profileError) {
        setLoading(false)
        setError('Your email was verified, but we could not finish setting up your account. Please contact support.')
        return
      }
    }

    setLoading(false)
    router.push('/dashboard/welcome')
    router.refresh()
  }, [email, router])

  const handleChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[index] = digit
    setDigits(next)
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    const next = Array(6).fill('')
    pasted.split('').forEach((char, i) => { next[i] = char })
    setDigits(next)
    const focusIdx = Math.min(pasted.length, 5)
    inputRefs.current[focusIdx]?.focus()
  }

  const handleResend = async () => {
    setResending(true)
    const supabase = createClient()
    await supabase.auth.resend({ type: 'signup', email })
    setResending(false)
    setCountdown(RESEND_SECONDS)
    setDigits(Array(6).fill(''))
    setError(null)
    inputRefs.current[0]?.focus()
  }

  const code = digits.join('')

  return (
    <>
      {/* Sits where the shell's description would (10px under the heading); the
          email comes from the URL, so it can't be passed to the server shell. */}
      <p className="-mt-3.5 text-[15px] leading-normal text-[var(--tikkitte-ink-soft)] sm:-mt-[18px]">
        Enter the 6-digit code sent to <span className="font-bold text-[var(--tikkitte-ink)] [overflow-wrap:anywhere]">{email}</span>
      </p>

      <form
        onSubmit={e => {
          e.preventDefault()
          verify(code)
        }}
        className="mt-6 flex flex-col gap-5"
      >
        <div className="flex gap-2 sm:gap-2.5" onPaste={handlePaste}>
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={el => { inputRefs.current[i] = el }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              aria-label={`Digit ${i + 1} of 6`}
              value={digit}
              onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              className={`h-14 w-full min-w-0 rounded-[14px] border text-center text-2xl font-bold tabular-nums text-[var(--tikkitte-ink)] outline-none transition-[border-color,box-shadow] focus-visible:border-[var(--tikkitte-blue-bright)] focus-visible:shadow-[0_0_0_3px_var(--tikkitte-blue-tint-soft)] ${
                digit ? 'border-[#c9c2ad] bg-white' : 'border-[var(--tikkitte-cream-border)] bg-[#f8f6f1]'
              }`}
            />
          ))}
        </div>

        {error && <FormError>{error}</FormError>}

        <Button type="submit" variant="primary" size="lg" disabled={code.length < 6 || loading} className="mt-1 w-full">
          {loading ? 'Verifying…' : 'Verify'}
        </Button>
      </form>

      <AuthCardFooter>
        {countdown > 0 ? (
          <span aria-live="polite">Resend code in {countdown}s</span>
        ) : (
          <button type="button" onClick={handleResend} disabled={resending} className={authLinkClass}>
            {resending ? 'Sending…' : 'Resend code'}
          </button>
        )}
        <Link href="/signup" className={authLinkClass}>
          Use a different email
        </Link>
      </AuthCardFooter>
    </>
  )
}
