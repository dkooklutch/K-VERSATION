import type { Metadata } from 'next'
import AccountPageClient from '@/components/AccountPageClient'

export const metadata: Metadata = { title: 'Account', robots: { index: false, follow: false } }

export default function AccountPage() {
  return <section className="form-page account-page"><div><div className="eyebrow">Membership / Your account</div><h1>YOUR<br />PLACE.</h1><p>Manage the member identity you use across K-VERSATION.</p></div><AccountPageClient /></section>
}
