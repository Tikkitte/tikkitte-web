'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from 'tikkitte-ui'
import { Label, fieldClass } from '@/components/dashboard/event-form/ui'
import PasswordField from '@/components/dashboard/PasswordField'
import { AuthSwitch, FormError } from '@/components/dashboard/AuthFormParts'

export default function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <>
      <form onSubmit={handleLogin} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="login-email">Email</Label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={fieldClass}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <label htmlFor="login-password" className="text-sm font-medium text-[var(--tikkitte-ink)]">Password</label>
            <Link href="/forgot-password" className="create-focus text-[13.5px] font-bold text-[var(--tikkitte-blue)] hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordField id="login-password" autoComplete="current-password" value={password} onChange={setPassword} />
        </div>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" variant="primary" size="lg" disabled={loading} className="mt-1 w-full">
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <AuthSwitch prompt="New to Tikkitte?" href="/signup" action="Create an account" />
    </>
  )
}
