import type { Metadata } from 'next'
import JoinForm from '@/components/JoinForm'

export const metadata: Metadata = { title: 'Join', description: 'Create a K-VERSATION member account or log in.' }

export default function Join() {
  return <section className="form-page"><div><div className="eyebrow">Membership / Your identity</div><h1>TAKE YOUR<br />PLACE.</h1><p>Create an account to comment with your username and receive new conversations, Studio releases, milestones, and occasional editorial updates.</p></div><JoinForm /></section>
}
