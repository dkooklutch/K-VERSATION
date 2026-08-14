'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MemberLoginForm, MemberSignupForm, type PublicMember } from '@/components/MemberAccessForms'

export default function JoinForm() {
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [member, setMember] = useState<PublicMember | null>(null)
  if (member) return <div className="member-welcome"><small>Member account</small><h2>Welcome, {member.username}.</h2><p>You are signed in. Your username will appear on comments you publish.</p><Link className="button" href="/">Go to homepage</Link></div>
  return <div className="member-join-panel">
    <div className="member-access-tabs" role="tablist" aria-label="Member access">
      <button role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>Create account</button>
      <button role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>Log in</button>
    </div>
    {mode === 'signup' ? <MemberSignupForm onSuccess={setMember} /> : <MemberLoginForm onSuccess={setMember} />}
  </div>
}
