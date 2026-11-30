import ForgotPasswordForm from './ForgotPasswordForm'
import CreateAuthShell from '@/components/dashboard/CreateAuthShell'

export default function ForgotPasswordPage() {
  return (
    <CreateAuthShell heading="Reset your password" description="We'll email you a link to set a new one.">
      <ForgotPasswordForm />
    </CreateAuthShell>
  )
}
