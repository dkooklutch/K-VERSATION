'use client'

import { useCallback, useEffect, useState } from 'react'

type Member = {
  id: string
  email: string
  username: string | null
  name: string | null
  age_range: string | null
  gender: string | null
  country: string | null
  consent_status: boolean
  consented_at: string
  joined_at: string
  unsubscribed_at: string | null
  account_created_at: string | null
  last_login_at: string | null
}

export default function MemberManager() {
  const [members, setMembers] = useState<Member[]>([])
  const [active, setActive] = useState(0)
  const [accounts, setAccounts] = useState(0)
  const [status, setStatus] = useState('Loading subscriber records…')
  const [refreshedAt, setRefreshedAt] = useState('')

  const load = useCallback(async (quiet = false) => {
    const response = await fetch('/api/host/members', { cache: 'no-store' })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      if (!quiet) setStatus(data.error || 'Subscriber records could not be loaded.')
      return
    }
    setMembers(data.members || [])
    setActive(Number(data.active || 0))
    setAccounts(Number(data.accounts || 0))
    setRefreshedAt(data.refreshedAt || new Date().toISOString())
    setStatus('')
  }, [])

  useEffect(() => {
    const initial = window.setTimeout(() => load(), 0)
    const interval = window.setInterval(() => load(true), 3000)
    const refresh = () => { if (document.visibilityState === 'visible') load(true) }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [load])

  async function unsubscribe(member: Member) {
    if (!window.confirm(`Unsubscribe ${member.email}?`)) return
    const response = await fetch('/api/host/members', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: member.id, action: 'unsubscribe' }),
    })
    if (!response.ok) setStatus('The subscriber could not be updated.')
    await load()
  }

  function exportCsv() {
    const escape = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`
    const rows = [
      ['Username', 'Email', 'Name', 'Age range', 'Gender', 'Country', 'Status', 'Joined'],
      ...members.map(member => [member.username, member.email, member.name, member.age_range, member.gender, member.country, member.unsubscribed_at ? 'Unsubscribed' : 'Active', member.joined_at]),
    ]
    const blob = new Blob([rows.map(row => row.map(escape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `k-versation-subscribers-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return <>
    <header className="host-head"><div><small>Manage / Members</small><h1>Members</h1><p>Consent-aware subscriber records, refreshed automatically from Supabase.</p></div></header>
    <section className="host-stats member-stats">
      <div><strong>{active}</strong><span>Active subscribers</span></div>
      <div><strong>{accounts}</strong><span>Member accounts</span></div>
      <div><strong>{members.length}</strong><span>All records</span></div>
    </section>
    <section className="host-panel member-panel">
      <div><small>Live records</small><h2>{members.length ? `${active} active subscriber${active === 1 ? '' : 's'}` : 'No subscribers yet'}</h2><p>{refreshedAt ? `Last checked ${new Date(refreshedAt).toLocaleTimeString()}. This page refreshes every 3 seconds.` : status}</p></div>
      <div><button className="button secondary" onClick={exportCsv} disabled={!members.length}>Export CSV</button></div>
    </section>
    {status && members.length > 0 && <p className="form-status" role="status">{status}</p>}
    {members.length > 0 && <div className="host-table member-table">
      {members.map(member => <div key={member.id}>
        <span><strong>{member.username || member.name || 'No username'}</strong><small>{member.email}</small></span>
        <span><small>{member.country || 'Country not provided'}</small><small>Joined {new Date(member.joined_at).toLocaleDateString()}</small></span>
        <em className={member.account_created_at ? 'is-active' : 'is-inactive'}>{member.account_created_at ? 'Account' : member.unsubscribed_at ? 'Unsubscribed' : 'Mailing list'}</em>
        {!member.unsubscribed_at && <button onClick={() => unsubscribe(member)}>Unsubscribe</button>}
      </div>)}
    </div>}
  </>
}
