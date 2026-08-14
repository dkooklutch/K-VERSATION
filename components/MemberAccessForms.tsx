'use client'

import { FormEvent, useState } from 'react'

export type PublicMember = { id: string; username: string; email: string }

async function submitForm(form: HTMLFormElement, endpoint: string) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(new FormData(form))),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.')
  return data.member as PublicMember
}

export function MemberLoginForm({ onSuccess }: { onSuccess: (member: PublicMember) => void }) {
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setStatus('Signing in…')
    try {
      const member = await submitForm(event.currentTarget, '/api/member/login')
      setStatus(`Welcome back, ${member.username}.`)
      dispatchEvent(new CustomEvent('kv:member-changed', { detail: member }))
      onSuccess(member)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Login is unavailable.')
    } finally {
      setSubmitting(false)
    }
  }
  return <form className="form-stack member-access-form" onSubmit={submit}>
    <label>Email or username<input name="identifier" required autoComplete="username" /></label>
    <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
    <button className="button" disabled={submitting}>{submitting ? 'Signing in…' : 'Log in'}</button>
    <p className="form-status" role="status">{status}</p>
  </form>
}

export function MemberSignupForm({ onSuccess, compact = false }: { onSuccess: (member: PublicMember) => void; compact?: boolean }) {
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setSubmitting(true)
    setStatus('Creating your account…')
    try {
      const member = await submitForm(form, '/api/member/signup')
      form.reset()
      setStatus(`Account created. Welcome, ${member.username}.`)
      dispatchEvent(new CustomEvent('kv:member-changed', { detail: member }))
      dispatchEvent(new CustomEvent('kv:stats-changed'))
      onSuccess(member)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Your account could not be created.')
    } finally {
      setSubmitting(false)
    }
  }
  return <form className="form-stack member-access-form" onSubmit={submit}>
    <label>Username<input name="username" required minLength={2} maxLength={40} autoComplete="username" aria-describedby={compact ? undefined : 'username-help'} />{!compact && <small id="username-help">Your username appears on your comments. Inappropriate names are not accepted.</small>}</label>
    <label>Email address<input name="email" type="email" required autoComplete="email" /></label>
    <label>Password<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" /><small>Use at least 10 characters.</small></label>
    {!compact && <>
      <label>Name (optional)<input name="name" autoComplete="name" maxLength={100} /></label>
      <label>Age range (optional)<select name="ageRange"><option value="">Prefer not to say</option><option>Under 18</option><option>18–24</option><option>25–34</option><option>35–44</option><option>45–54</option><option>55+</option></select></label>
      <label>Gender (optional)<input name="gender" maxLength={50} /></label>
      <label>Country (optional)<input name="country" autoComplete="country-name" maxLength={100} /></label>
    </>}
    <label className="consent"><input type="checkbox" name="consent" value="true" required /> I agree to receive K-VERSATION conversation, Studio, milestone, and occasional editorial updates.</label>
    <input className="honey" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
    <button className="button" disabled={submitting}>{submitting ? 'Creating account…' : 'Create member account'}</button>
    <p className="form-status" role="status">{status}</p>
  </form>
}
