import ForgotPasswordForm from './ForgotPasswordForm'
import CreateAuthShell from '@/components/dashboard/CreateAuthShell'

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <CreateAuthShell heading="Reset your password" description="We'll email you a link to set a new one.">
      {error === 'expired' && <p role="alert" className="mb-5 text-sm text-red-600">That link has expired. Request a new one.</p>}
      <ForgotPasswordForm />
    </CreateAuthShell>
  )
}
