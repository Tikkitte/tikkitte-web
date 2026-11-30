import Link from 'next/link'

export function FormError({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="text-sm text-[#b42318]">{children}</p>
}

// Footer row of a sign in style card: a hairline, then centred secondary
// actions, so the full-width button above stays the one obvious action.
export function AuthCardFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-[var(--tikkitte-cream-border)] pt-5 text-center text-[14.5px] text-[var(--tikkitte-ink-soft)]">
      {children}
    </div>
  )
}

export const authLinkClass = 'create-focus whitespace-nowrap font-bold text-[var(--tikkitte-blue)] hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline'

// The "switch to the other form" line under the submit button.
export function AuthSwitch({ prompt, href, action }: { prompt?: string; href: string; action: string }) {
  return (
    <AuthCardFooter>
      <p>
        {prompt && <>{prompt}{' '}</>}
        <Link href={href} className={authLinkClass}>
          {action}
        </Link>
      </p>
    </AuthCardFooter>
  )
}
