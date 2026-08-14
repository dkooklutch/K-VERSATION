'use client'

import { useState } from 'react'
import { MemberSignupForm, type PublicMember } from '@/components/MemberAccessForms'

export default function EmailSignup() {
  const [member, setMember] = useState<PublicMember | null>(null)
  if (member) return <div className="member-inline-welcome"><strong>Welcome, {member.username}.</strong><p>Your member account is active and you are signed in.</p></div>
  return <MemberSignupForm compact onSuccess={setMember} />
}
