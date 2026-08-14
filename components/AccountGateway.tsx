'use client'

import { useEffect, useState } from 'react'
import { MemberLoginForm, MemberSignupForm, type PublicMember } from '@/components/MemberAccessForms'

export default function AccountGateway({ onMember, onGuest }: { onMember: (member: PublicMember) => void; onGuest: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])
  return <div className="account-gateway" role="dialog" aria-modal="true" aria-labelledby="account-gateway-title">
    <div className="account-gateway-brand">K—VERSATION <span>Member access</span></div>
    <div className="account-gateway-panel">
      <div className="eyebrow">Before you enter</div>
      <h1 id="account-gateway-title">{mode === 'login' ? 'WELCOME BACK.' : 'JOIN THE CONVERSATION.'}</h1>
      <p>{mode === 'login' ? 'Log in with your email or username. Your member identity follows you across the site.' : 'Create an account to comment with your username and receive new work.'}</p>
      <div className="member-access-tabs" role="tablist" aria-label="Member access">
        <button role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>Log in</button>
        <button role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>Create account</button>
      </div>
      {mode === 'login' ? <MemberLoginForm onSuccess={onMember} /> : <MemberSignupForm compact onSuccess={onMember} />}
      <button className="account-guest" onClick={onGuest}>Continue as guest <span>↗</span></button>
    </div>
  </div>
}
