import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cleanText, hasDatabase, limited, requestKey, validEmail } from '@/lib/security'
import { hashMemberPassword, saveMemberSession } from '@/lib/member-auth'
import { usernameResult } from '@/lib/username'

const headers = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function POST(req: NextRequest) {
  if (limited(requestKey(req.headers, 'member-signup'), 5, 15 * 60_000)) return NextResponse.json({ error: 'Please wait before trying again.' }, { status: 429, headers })
  if (!hasDatabase()) return NextResponse.json({ error: 'Membership is temporarily unavailable.' }, { status: 503, headers })
  try {
    const body = await req.json()
    if (body.website) return NextResponse.json({ ok: true }, { headers })
    if (!validEmail(body.email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400, headers })
    const usernameCheck = usernameResult(body.username)
    if (!usernameCheck.username) return NextResponse.json({ error: 'error' in usernameCheck && usernameCheck.error ? usernameCheck.error : 'Username is required.' }, { status: 400, headers })
    if (typeof body.password !== 'string' || body.password.length < 10 || body.password.length > 128) return NextResponse.json({ error: 'Password must be between 10 and 128 characters.' }, { status: 400, headers })
    if (body.consent !== 'true' && body.consent !== true) return NextResponse.json({ error: 'Consent is required.' }, { status: 400, headers })

    const db = createAdminClient()
    const email = String(body.email).toLowerCase()
    const [{ data: usernameOwner }, { data: existing }] = await Promise.all([
      db.from('subscribers').select('id,email').eq('username', usernameCheck.username).maybeSingle(),
      db.from('subscribers').select('id,email,password_hash').eq('email', email).maybeSingle(),
    ])
    if (usernameOwner && usernameOwner.email !== email) return NextResponse.json({ error: 'That username is already in use.' }, { status: 409, headers })
    if (existing?.password_hash) return NextResponse.json({ error: 'An account already exists for that email. Log in instead.' }, { status: 409, headers })

    const now = new Date().toISOString()
    const row = {
      email,
      username: usernameCheck.username,
      password_hash: hashMemberPassword(body.password),
      name: cleanText(body.name, 100) || null,
      age_range: cleanText(body.ageRange, 40) || null,
      gender: cleanText(body.gender, 50) || null,
      country: cleanText(body.country, 100) || null,
      consent_status: true,
      consented_at: now,
      account_created_at: now,
      last_login_at: now,
      unsubscribed_at: null,
    }
    const result = existing
      ? await db.from('subscribers').update(row).eq('id', existing.id).select('id,email,username').single()
      : await db.from('subscribers').insert(row).select('id,email,username').single()
    if (result.error || !result.data?.username) throw result.error || new Error('Account was not returned.')
    await saveMemberSession({ id: result.data.id, email: result.data.email, username: result.data.username })
    return NextResponse.json({ ok: true, member: result.data }, { headers })
  } catch (error) {
    console.error('member signup failed', error)
    return NextResponse.json({ error: 'Your account could not be created.' }, { status: 500, headers })
  }
}
