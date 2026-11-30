// Decorative product pictures for the sign up and sign in pages
// (design: handoff/BUILD-SPEC.md). Everything here is aria-hidden by the caller.
// The stub divider is a 2px dashed border: iOS Safari draws a 1.5px dashed
// border as a single dot.

const QR_PATH = 'M8 0h1v1h-1zM9 0h1v1h-1zM11 0h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM11 1h1v1h-1zM12 1h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM12 2h1v1h-1zM8 3h1v1h-1zM12 3h1v1h-1zM9 4h1v1h-1zM11 4h1v1h-1zM12 4h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM11 5h1v1h-1zM9 6h1v1h-1zM11 6h1v1h-1zM12 6h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM0 8h1v1h-1zM1 8h1v1h-1zM4 8h1v1h-1zM9 8h1v1h-1zM11 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM0 9h1v1h-1zM4 9h1v1h-1zM7 9h1v1h-1zM9 9h1v1h-1zM14 9h1v1h-1zM15 9h1v1h-1zM17 9h1v1h-1zM18 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM0 10h1v1h-1zM2 10h1v1h-1zM3 10h1v1h-1zM4 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM12 10h1v1h-1zM13 10h1v1h-1zM14 10h1v1h-1zM17 10h1v1h-1zM18 10h1v1h-1zM19 10h1v1h-1zM20 10h1v1h-1zM2 11h1v1h-1zM3 11h1v1h-1zM4 11h1v1h-1zM5 11h1v1h-1zM12 11h1v1h-1zM17 11h1v1h-1zM18 11h1v1h-1zM19 11h1v1h-1zM0 12h1v1h-1zM1 12h1v1h-1zM2 12h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM8 12h1v1h-1zM9 12h1v1h-1zM10 12h1v1h-1zM13 12h1v1h-1zM14 12h1v1h-1zM15 12h1v1h-1zM16 12h1v1h-1zM17 12h1v1h-1zM20 12h1v1h-1zM9 13h1v1h-1zM10 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM14 13h1v1h-1zM15 13h1v1h-1zM18 13h1v1h-1zM20 13h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM14 14h1v1h-1zM18 14h1v1h-1zM19 14h1v1h-1zM13 15h1v1h-1zM15 15h1v1h-1zM16 15h1v1h-1zM17 15h1v1h-1zM18 15h1v1h-1zM19 15h1v1h-1zM9 16h1v1h-1zM13 16h1v1h-1zM14 16h1v1h-1zM15 16h1v1h-1zM16 16h1v1h-1zM17 16h1v1h-1zM8 17h1v1h-1zM11 17h1v1h-1zM16 17h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM9 18h1v1h-1zM10 18h1v1h-1zM13 18h1v1h-1zM14 18h1v1h-1zM15 18h1v1h-1zM18 18h1v1h-1zM9 19h1v1h-1zM11 19h1v1h-1zM12 19h1v1h-1zM17 19h1v1h-1zM20 19h1v1h-1zM8 20h1v1h-1zM9 20h1v1h-1zM10 20h1v1h-1zM12 20h1v1h-1zM13 20h1v1h-1zM14 20h1v1h-1zM16 20h1v1h-1zM17 20h1v1h-1zM20 20h1v1h-1z'

function Qr({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 21 21" shapeRendering="crispEdges" className="block shrink-0">
      <rect width="21" height="21" fill="#ffffff" />
      <path d={QR_PATH} fill="#191917" />
      {[[0, 0], [14, 0], [0, 14]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#191917" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#ffffff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#191917" />
        </g>
      ))}
    </svg>
  )
}

const chipClass = 'absolute inline-flex items-center gap-2.5 whitespace-nowrap rounded-full bg-white py-2.5 pl-2.5 pr-4 text-sm font-bold text-[#191917] shadow-[0_14px_34px_rgba(0,0,0,0.35)]'

function Chip({ tone, className, children }: { tone: 'sale' | 'valid'; className: string; children: React.ReactNode }) {
  return (
    <div className={`${chipClass} ${className}`}>
      <span className={`flex size-7 items-center justify-center rounded-full ${tone === 'sale' ? 'bg-[#f9e5dc] text-[#c4532a]' : 'bg-[#dcefe6] text-[#1f7a5c]'}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {tone === 'sale' ? (
            <>
              <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
              <path d="M14 6v2" /><path d="M14 11v2" /><path d="M14 16v2" />
            </>
          ) : (
            <path d="m5 12 5 5 9-10" />
          )}
        </svg>
      </span>
      {children}
    </div>
  )
}

function TicketStub({ qrSize, className }: { qrSize: number; className: string }) {
  return (
    <div className={`absolute flex items-center gap-4 rounded-[18px] bg-[#f4f2ec] py-3.5 pl-3.5 pr-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.45)] ${className}`}>
      <div className="shrink-0 rounded-[10px] bg-white p-1.5">
        <Qr size={qrSize} />
      </div>
      <div className="min-w-0 border-l-2 border-dashed border-[#c9c2ad] pl-4">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#5f5d54]">Early Bird</p>
        <p className="create-display mb-1.5 mt-1 truncate text-xl text-[#191917]">Sunset Sessions</p>
        <p className="text-[12.5px] text-[#5f5d54]">Admit 1 · Sat 12 Dec</p>
      </div>
    </div>
  )
}

function EventCard({ className }: { className: string }) {
  return (
    <div className={`absolute w-[236px] overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.45)] ${className}`}>
      <div className="relative h-44 overflow-hidden bg-[#2565d0]">
        <div className="absolute -bottom-[70px] -right-[46px] size-[190px] rounded-full bg-[#f4c76b]" />
        <div className="absolute inset-x-0 bottom-[34px] h-0.5 bg-white/35" />
        <p className="create-display absolute left-[18px] top-4 text-[40px] leading-[0.92] text-white">Sunset<br />Sessions</p>
        <p className="absolute bottom-3 left-[18px] text-[11px] font-bold uppercase tracking-[0.14em] text-white">Accra · Sat 12 Dec</p>
      </div>
      <div className="px-4 pb-4 pt-3.5">
        <p className="create-display text-[22px] text-[#191917]">Sunset Sessions</p>
        <p className="mb-3 mt-1.5 text-[13px] text-[#5f5d54]">Sat 12 Dec · Accra</p>
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold text-[#191917]">From GHS 150</span>
          <span className="rounded-full bg-[#2565d0] px-3 py-[7px] text-[12.5px] font-bold text-white">Get tickets</span>
        </div>
      </div>
    </div>
  )
}

// Desktop: event card, sale chip, valid chip and ticket stub, overlapping.
export function DesktopAuthArt() {
  return (
    <div aria-hidden="true" className="relative h-[380px] select-none">
      <EventCard className="left-10 top-1.5 -rotate-5" />
      <Chip tone="sale" className="left-[330px] top-[52px]">New sale · Early Bird</Chip>
      <Chip tone="valid" className="left-[448px] top-[168px]">Ticket valid</Chip>
      <TicketStub qrSize={76} className="left-[236px] top-[228px] w-[330px] rotate-3" />
    </div>
  )
}

// Phone: just the ticket stub and the valid chip. Dropped on very narrow
// screens, where it would crowd the headline.
export function PhoneAuthArt() {
  return (
    <div aria-hidden="true" className="relative mt-6 h-[140px] select-none max-[359px]:hidden">
      <TicketStub qrSize={62} className="left-1 top-3.5 w-[300px] max-w-[calc(100%-8px)] -rotate-3" />
      <Chip tone="valid" className="right-0.5 top-0">Ticket valid</Chip>
    </div>
  )
}
