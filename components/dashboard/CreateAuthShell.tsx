import Image from 'next/image'
import Link from 'next/link'
import { Card } from 'tikkitte-ui'
import { DesktopAuthArt, PhoneAuthArt } from './CreateAuthArt'

// Sign up and sign in layout (design: handoff/BUILD-SPEC.md, second half).
// Desktop is a dark panel beside the form; phones and tablets get a short dark
// band with the form card overlapping it.

type Props = {
  children: React.ReactNode
  heading: string
  description?: React.ReactNode
  // For a description that only adds tone (sign in): phones keep just the heading.
  hideDescriptionOnPhone?: boolean
}

function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="create-focus inline-flex items-center gap-2.5 self-start" aria-label="Tikkitte home">
      <Image src="/images/logo.png" alt="" width={44} height={30} preload className={compact ? 'h-[23px] w-auto' : 'h-[30px] w-auto'} />
      <span className={`create-display tracking-[0.02em] text-white ${compact ? 'text-xl' : 'text-[26px]'}`}>Tikkitte</span>
      <span className={`rounded-full bg-[#2e6fe6] font-bold uppercase tracking-[0.14em] text-white ${compact ? 'px-2.5 py-1 text-[9px]' : 'px-3 py-1.5 text-[11px]'}`}>Create</span>
    </Link>
  )
}

function Headline({ className }: { className: string }) {
  return (
    <p className={`create-display leading-[0.98] tracking-[-0.005em] ${className}`}>
      <span className="text-white">Sell tickets.</span>
      <br />
      <span className="text-[#2e6fe6]">Get paid directly.</span>
    </p>
  )
}

const BENEFITS = [
  {
    title: 'List in minutes',
    body: 'Ticket types, sale windows and a public event page.',
    color: '#f0a07c',
    icon: <><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 6v2" /><path d="M14 11v2" /><path d="M14 16v2" /></>,
  },
  {
    title: 'Get paid',
    body: 'Payouts to Mobile Money or your bank.',
    color: '#7fd1b0',
    icon: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  },
  {
    title: 'Scan at the door',
    body: 'Door staff check tickets from any phone.',
    color: '#9bbcf3',
    icon: <><path d="M4 8V6a2 2 0 0 1 2-2h2" /><path d="M16 4h2a2 2 0 0 1 2 2v2" /><path d="M20 16v2a2 2 0 0 1-2 2h-2" /><path d="M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M4 12h16" /></>,
  },
]

// A one-line version of the site footer, kept at the bottom of the screen so
// the page doesn't just stop under the form.
const FOOTER_LINKS = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/contact', label: 'Contact' },
]

function AuthFooter() {
  return (
    <footer className="mt-auto px-4 pb-5 xl:px-12 xl:pb-7">
      <div className="mx-auto flex max-w-[456px] flex-wrap items-center justify-center gap-x-5 border-t border-[var(--tikkitte-cream-border)] pt-4 text-[13px] text-[var(--tikkitte-ink-soft)]">
        <p>© {new Date().getFullYear()} Tikkitte</p>
        <nav aria-label="Legal and contact" className="flex gap-x-5">
          {FOOTER_LINKS.map(l => (
            <Link key={l.href} href={l.href} className="create-focus py-1.5 transition-colors hover:text-[var(--tikkitte-ink)] hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

export default function CreateAuthShell({ children, heading, description, hideDescriptionOnPhone }: Props) {
  return (
    <main className="create-auth flex min-h-dvh flex-col bg-[var(--tikkitte-cream)] xl:flex-row">
      <section aria-label="About Tikkitte" className="hidden w-[min(760px,55%)] shrink-0 flex-col bg-[#191917] px-16 pb-10 pt-12 xl:flex">
        <Logo />
        <div className="mt-10">
          <DesktopAuthArt />
        </div>
        <div className="mt-auto flex flex-col gap-[30px] pt-10">
          <Headline className="text-6xl" />
          <ul className="grid grid-cols-3 gap-x-7">
            {BENEFITS.map(b => (
              <li key={b.title} className="flex flex-col gap-2.5">
                <span className="flex size-[38px] items-center justify-center rounded-[11px] bg-white/[0.08]">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={b.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{b.icon}</svg>
                </span>
                <p className="text-[15px] font-bold text-white">{b.title}</p>
                <p className="text-[13.5px] leading-[1.45] text-[#c9c6ba]">{b.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="About Tikkitte" className="overflow-hidden bg-[#191917] px-5 pb-[76px] pt-[22px] xl:hidden">
        <div className="mx-auto flex max-w-[456px] flex-col">
          <Logo compact />
          <Headline className="mt-7 text-[34px] min-[360px]:text-[40px]" />
          <PhoneAuthArt />
        </div>
      </section>

      <div className="flex flex-1 flex-col">
        <div className="relative -mt-[52px] px-4 pb-8 xl:mt-0 xl:flex xl:flex-1 xl:items-center xl:justify-center xl:px-12 xl:pt-12">
          <Card variant="elevated" className="mx-auto w-full max-w-[456px] xl:mx-0">
            <div className="p-5 min-[375px]:p-6 sm:p-10">
              <h1 className="create-display text-[28px] min-[375px]:text-[32px] sm:text-[42px]">{heading}</h1>
              {description && <p className={`mt-2.5 text-[15px] leading-normal text-[var(--tikkitte-ink-soft)] ${hideDescriptionOnPhone ? 'hidden sm:block' : ''}`}>{description}</p>}
              <div className="mt-6 sm:mt-7">{children}</div>
            </div>
          </Card>
        </div>
        <AuthFooter />
      </div>
    </main>
  )
}
