'use client'

import { useState } from 'react'
import { Button } from 'tikkitte-ui'
import { createClient } from '@/lib/supabase/client'
import { CheckCircleIcon, Label, fieldClass } from '@/components/dashboard/event-form/ui'
import { AuthSwitch, FormError } from '@/components/dashboard/AuthFormParts'

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <>
        <p role="status" className="flex items-start gap-2.5 rounded-[14px] bg-[#dcefe6] px-4 py-3.5 text-sm leading-normal text-[var(--tikkitte-ink)]">
          <CheckCircleIcon className="mt-px shrink-0 text-[#1f7a5c]" />
          <span className="min-w-0">
            If an account exists for <span className="font-bold [overflow-wrap:anywhere]">{email}</span>, we&apos;ve sent a link to reset your password.
          </span>
        </p>
        <AuthSwitch href="/login" action="Back to sign in" />
      </>
    )
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="forgot-email">Email</Label>
          <input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={fieldClass}
            placeholder="you@example.com"
          />
        </div>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" variant="primary" size="lg" disabled={loading} className="mt-1 w-full">
          {loading ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>

      <AuthSwitch prompt="Remembered it?" href="/login" action="Back to sign in" />
    </>
  )
}
