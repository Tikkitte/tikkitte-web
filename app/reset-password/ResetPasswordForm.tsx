'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from 'tikkitte-ui'
import { createClient } from '@/lib/supabase/client'
import { Label } from '@/components/dashboard/event-form/ui'
import PasswordField from '@/components/dashboard/PasswordField'
import { FormError } from '@/components/dashboard/AuthFormParts'

export default function ResetPasswordForm() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <Label htmlFor="reset-password">New password</Label>
        <PasswordField
          id="reset-password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          placeholder="At least 8 characters"
        />
      </div>
      <div>
        <Label htmlFor="reset-password-confirm">Confirm password</Label>
        <PasswordField id="reset-password-confirm" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} />
      </div>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" variant="primary" size="lg" disabled={loading} className="mt-1 w-full">
        {loading ? 'Saving…' : 'Save new password'}
      </Button>
    </form>
  )
}
