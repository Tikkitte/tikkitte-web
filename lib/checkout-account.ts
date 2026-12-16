'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export type CheckoutAccount = { id: string; email: string; name: string; suggestedName: string; phone: string }

export function useCheckoutAccount() {
  const [account, setAccount] = useState<CheckoutAccount | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guest, setGuest] = useState(false)
  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const supabase = createClient()
        // If the session can't be read, check out as a guest (today's flow,
        // which replaces the session anyway) rather than blocking Pay.
        const user = await supabase.auth.getUser().then(({ data }) => data.user, () => null)
        if (user && !user.is_anonymous && user.email) {
          const { data: profile, error: profileError } = await supabase.from('user_profile').select('name, phone_number').eq('id', user.id).maybeSingle()
          if (profileError) throw profileError
          if (active) setAccount({ id: user.id, email: user.email, name: profile?.name?.trim() ? profile.name : '', suggestedName: typeof user.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : '', phone: profile?.phone_number ?? '' })
        }
      } catch {
        if (active) setError('Could not load your account. Reload the page to try again.')
      } finally {
        if (active) setReady(true)
      }
    }
    void load()
    return () => { active = false }
  }, [])
  return { account, accountMode: !!account && !guest, guest, useGuest: () => setGuest(true), ready, error }
}

// Recheck the session and profile at Pay so another tab cannot switch buyers.
export async function prepareAccountCheckout(account: CheckoutAccount, name: string, acknowledgement: Record<string, unknown> | null, phone?: string) {
  const supabase = createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user || user.is_anonymous || user.id !== account.id || user.email !== account.email) throw new Error('Your checkout session changed. Reload the page to try again.')
  const { data: profile, error: profileError } = await supabase.from('user_profile').select('name').eq('id', user.id).maybeSingle()
  if (profileError) throw profileError
  if (!profile) {
    const { error } = await supabase.from('user_profile').upsert({ id: user.id, email: account.email, name, ...(phone ? { phone_number: phone } : {}) }, { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw error
  } else if (!profile.name?.trim()) {
    let query = supabase.from('user_profile').update({ name }).eq('id', user.id)
    query = profile.name === null ? query.is('name', null) : query.eq('name', profile.name)
    const { error } = await query
    if (error) throw error
  } else if (profile.name !== account.name) {
    throw new Error('Your account name changed. Reload the page to try again.')
  }
  const { data: saved, error: savedError } = await supabase.from('user_profile').select('name').eq('id', user.id).single()
  if (savedError) throw savedError
  if (!saved.name?.trim() || (!account.name && saved.name !== name)) throw new Error('Your account name changed. Reload the page to try again.')
  if (acknowledgement) {
    const { error } = await supabase.auth.updateUser({ data: acknowledgement })
    if (error) throw error
  }
  const { data, error } = await supabase.auth.refreshSession()
  if (error || !data.session || data.session.user.id !== account.id || data.session.user.is_anonymous) throw new Error('Your checkout session expired. Please try again.')
  return data.session.access_token
}
