import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import CreateAuthShell from '@/components/dashboard/CreateAuthShell'
import { AuthSwitch } from '@/components/dashboard/AuthFormParts'
import ResetPasswordForm from './ResetPasswordForm'

export default async function ResetPasswordPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return (
      <CreateAuthShell heading="Link expired" description="This password reset link is invalid or has expired.">
        {/* Pill button styles from tikkitte-ui, on a Next link. */}
        <Link href="/forgot-password" className="tk-button tk-button--primary tk-button--lg w-full">
          Request a new link
        </Link>
        <AuthSwitch href="/login" action="Back to sign in" />
      </CreateAuthShell>
    )
  }

  return (
    <CreateAuthShell heading="Set a new password" description="Choose a new password for your account." hideDescriptionOnPhone>
      <ResetPasswordForm />
    </CreateAuthShell>
  )
}
