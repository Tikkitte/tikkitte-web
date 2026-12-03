'use client'

import { useRef, useState } from 'react'

export default function TableInstagram({ message, handle }: { message: string; handle: string }) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [notice, setNotice] = useState('')
  async function copy(open: boolean) {
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        navigator.clipboard.writeText(message),
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Clipboard timeout')), 1500) }),
      ])
      setNotice(`Message copied. Paste it in your chat with @${handle} and send it.`)
      if (open) window.location.href = `https://ig.me/m/${encodeURIComponent(handle)}`
    } catch {
      textarea.current?.focus()
      textarea.current?.select()
      setNotice('Copy the message above, then tap Open Instagram.')
    } finally { clearTimeout(timeout) }
  }
  return <section className="mt-4 space-y-3 rounded-2xl border border-[#B8EDF7] bg-[#EFFBFE] p-4">
    <h3 className="font-semibold">Pay the balance</h3>
    <textarea ref={textarea} aria-label="Message to send on Instagram" readOnly value={message} rows={6} className="w-full rounded-xl border border-[#B8EDF7] bg-white p-3 text-sm" />
    <button type="button" onClick={() => void copy(true)} className="min-h-11 w-full rounded-full bg-[#1596B7] px-4 py-3 text-sm font-semibold text-white">Copy message &amp; open Instagram</button>
    <div className="flex flex-wrap gap-3 text-sm"><button type="button" onClick={() => void copy(false)} className="min-h-11 underline">Copy message</button><a className="inline-flex min-h-11 items-center underline" href={`https://www.instagram.com/${encodeURIComponent(handle)}/`}>Open @{handle} on Instagram</a></div>
    <p role="status" className="text-sm">{notice || 'Paste the message into your Instagram chat and send it.'}</p>
  </section>
}
