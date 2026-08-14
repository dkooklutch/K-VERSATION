'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Nav from './Nav'
import Footer from './Footer'
import OpeningSequence from './OpeningSequence'
import AnalyticsBeacon from './AnalyticsBeacon'
import AccountGateway from './AccountGateway'
import type { PublicMember } from './MemberAccessForms'

export default function SiteWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isHost = pathname.startsWith('/host') || pathname.startsWith('/admin')
  const [openingDone, setOpeningDone] = useState(false)
  const [accessLoaded, setAccessLoaded] = useState(false)
  const [member, setMember] = useState<PublicMember | null>(null)
  const [guest, setGuest] = useState(false)
  const completeOpening = useCallback(() => setOpeningDone(true), [])

  useEffect(() => {
    if (isHost) return
    const guestAccess = sessionStorage.getItem('kv-guest-access') === '1'
    fetch('/api/member/session', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : { member: null })
      .then(data => setMember(data.member || null))
      .catch(() => setMember(null))
      .finally(() => { setGuest(guestAccess); setAccessLoaded(true) })
  }, [isHost])

  useEffect(() => {
    if (isHost) return
    const changed = (event: Event) => setMember((event as CustomEvent<PublicMember>).detail || null)
    addEventListener('kv:member-changed', changed)
    return () => removeEventListener('kv:member-changed', changed)
  }, [isHost])

  if (isHost) return <>{children}</>
  const showGateway = openingDone && accessLoaded && !member && !guest && pathname !== '/join'
  return <>
    <OpeningSequence onComplete={completeOpening} />
    {showGateway && <AccountGateway onMember={next => setMember(next)} onGuest={() => { sessionStorage.setItem('kv-guest-access', '1'); setGuest(true) }} />}
    <Nav />
    <AnalyticsBeacon path={pathname} />
    <main id="main-content">{children}</main>
    <Footer />
  </>
}
