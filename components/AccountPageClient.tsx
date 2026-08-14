'use client'

import { useEffect, useState } from 'react'
import { MemberLoginForm, type PublicMember } from '@/components/MemberAccessForms'

export default function AccountPageClient() {
  const [loaded, setLoaded] = useState(false)
  const [member, setMember] = useState<PublicMember | null>(null)
  useEffect(() => { fetch('/api/member/session', { cache: 'no-store' }).then(r => r.json()).then(data => setMember(data.member || null)).finally(() => setLoaded(true)) }, [])
  async function logout() {
    await fetch('/api/member/logout', { method: 'POST' })
    setMember(null)
    dispatchEvent(new CustomEvent('kv:member-changed'))
  }
  if (!loaded) return <p>Loading your account…</p>
  if (!member) return <div><h2>Log in</h2><MemberLoginForm onSuccess={setMember} /></div>
  return <div className="member-account-card"><div className="eyebrow">Signed in</div><h2>@{member.username}</h2><p>{member.email}</p><p>Your username appears on comments you publish. Your session remains active across visits on this device.</p><button className="button secondary" onClick={logout}>Log out</button></div>
}
