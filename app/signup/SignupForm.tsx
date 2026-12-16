'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from 'tikkitte-ui'
import { Label, fieldClass } from '@/components/dashboard/event-form/ui'
import PasswordField from '@/components/dashboard/PasswordField'
import { AuthSwitch, FormError } from '@/components/dashboard/AuthFormParts'

export default function SignupForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setAlreadyRegistered(false)
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: name } },
    })
    if (error) {
      setLoading(false)
      setError(error.message)
      return
    }
    if (data.user?.identities && data.user.identities.length === 0) {
      setLoading(false)
      setAlreadyRegistered(true)
      return
    }
    setLoading(false)
    router.push(`/auth/verify?email=${encodeURIComponent(email)}`)
  }

  return (
    <>
      {alreadyRegistered && (
        <p role="status" className="mb-5 rounded-[14px] bg-[var(--tikkitte-cream)] px-4 py-3 text-sm text-[var(--tikkitte-ink-soft)]">
          An account with this email already exists.{' '}
          <Link href="/login" className="create-focus font-bold text-[var(--tikkitte-blue)] hover:underline">
            Sign in instead
          </Link>{' '}or{' '}
          <Link href="/forgot-password" className="create-focus font-bold text-[var(--tikkitte-blue)] hover:underline">reset your password</Link>.
        </p>
      )}

      <form onSubmit={handleSignup} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="signup-name">Your name or organization</Label>
          <input
            id="signup-name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={e => setName(e.target.value)}
            className={fieldClass}
            placeholder="e.g. Club Aria Events"
          />
        </div>
        <div>
          <Label htmlFor="signup-email">Email</Label>
          <input
            id="signup-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => {
              setEmail(e.target.value)
              setAlreadyRegistered(false)
            }}
            className={fieldClass}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <Label htmlFor="signup-password">Password</Label>
          <PasswordField
            id="signup-password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            placeholder="At least 8 characters"
          />
        </div>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" variant="primary" size="lg" disabled={loading} className="mt-1 w-full">
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <AuthSwitch prompt="Already have an account?" href="/login" action="Sign in" />
    </>
  )
}
