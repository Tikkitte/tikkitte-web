import LoginForm from './LoginForm'
import CreateAuthShell from '@/components/dashboard/CreateAuthShell'

export default function LoginPage() {
  return <CreateAuthShell heading="Welcome back" description="Sign in to manage your events." hideDescriptionOnPhone><LoginForm /></CreateAuthShell>
}
