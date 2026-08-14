'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import PublicationLogo from './PublicationLogo'
import type { PublicMember } from './MemberAccessForms'

const links = [['Conversations','/conversations'], ['Studio','/papers'], ['About','/about'], ['Questions','/questions'], ['Join','/join']]

export default function Nav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [member, setMember] = useState<PublicMember | null>(null)
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [open])
  useEffect(()=>{if(!open)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false)};addEventListener('keydown',close);return()=>removeEventListener('keydown',close)},[open])
  useEffect(()=>{const load=()=>fetch('/api/member/session',{cache:'no-store'}).then(r=>r.ok?r.json():{member:null}).then(data=>setMember(data.member||null)).catch(()=>{});load();const changed=(event:Event)=>setMember((event as CustomEvent<PublicMember>).detail||null);addEventListener('kv:member-changed',changed);return()=>removeEventListener('kv:member-changed',changed)},[])
  return <><header className="site-header">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="nav-left"><nav className="nav-desktop" aria-label="Primary">
        {links.slice(0,4).map(([label, href], i) => <Link key={href} href={href} onClick={()=>setOpen(false)} aria-current={pathname.startsWith(href) ? 'page' : undefined}><small>0{i + 1}</small>{label}</Link>)}
      </nav>
    </div>
    <span className="nav-centered-logo" onClick={e => { setOpen(false);if (pathname === '/') { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }) } }}><span className="nav-logo-full"><PublicationLogo href="/" /></span><span className="nav-logo-compact"><PublicationLogo variant="compact" href="/" /></span></span>
    <div className="nav-actions"><Link className="nav-subscribe" href={member?'/account':'/join'} onClick={()=>setOpen(false)}>{member?`@${member.username}`:'Join / Subscribe'}</Link><button className="menu-trigger" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(v => !v)}><span>{open ? 'Close' : 'Menu'}</span><i /></button></div>
  </header>
    <div id="mobile-menu" className={`mobile-menu ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open?true:undefined}>
      <nav aria-label="Mobile primary">{links.map(([label, href], i) => {const accountLink=href==='/join'&&member;return <Link key={href} href={accountLink?'/account':href} onClick={()=>setOpen(false)}><small>0{i + 1}</small>{accountLink?`@${member.username}`:label}<span>↗</span></Link>})}</nav>
      <p>Korea, through people.<br /><a href="mailto:thekversation@gmail.com">thekversation@gmail.com</a></p>
    </div>
  </>
}
