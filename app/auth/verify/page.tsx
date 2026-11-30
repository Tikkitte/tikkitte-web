import { Suspense } from 'react'
import CreateAuthShell from '@/components/dashboard/CreateAuthShell'
import VerifyForm from './VerifyForm'

export default function VerifyPage() {
  return (
    <CreateAuthShell heading="Verify your email">
      <Suspense>
        <VerifyForm />
      </Suspense>
    </CreateAuthShell>
  )
}
