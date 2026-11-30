import Link from 'next/link'

export function FormError({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="text-sm text-[#b42318]">{children}</p>
}

// The "switch to the other form" line under the submit button, set off by a
// hairline so the full-width button stays the one obvious action.
export function AuthSwitch({ prompt, href, action }: { prompt: string; href: string; action: string }) {
  return (
    <p className="mt-6 border-t border-[var(--tikkitte-cream-border)] pt-5 text-center text-[14.5px] text-[var(--tikkitte-ink-soft)]">
      {prompt}{' '}
      <Link href={href} className="create-focus whitespace-nowrap font-bold text-[var(--tikkitte-blue)] hover:underline">
        {action}
      </Link>
    </p>
  )
}
