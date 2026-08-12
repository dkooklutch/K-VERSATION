import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cleanText, hasDatabase, limited, requestKey, validEmail } from '@/lib/security'
import { usernameResult } from '@/lib/username'

const developmentSubscribers = new Map<string, object>()

export async function POST(req: NextRequest) {
  if (limited(requestKey(req.headers, 'subscribe'), 5, 60_000)) return NextResponse.json({ error: 'Please wait before trying again.' }, { status: 429 })
  try {
    const body = await req.json()
    if (body.website) return NextResponse.json({ ok: true })
    if (!validEmail(body.email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    if (body.consent !== 'true' && body.consent !== true) return NextResponse.json({ error: 'Consent is required.' }, { status: 400 })
    const usernameCheck = usernameResult(body.username)
    if (usernameCheck.error) return NextResponse.json({ error: usernameCheck.error }, { status: 400 })
    const row = {
      email: String(body.email).toLowerCase(),
      username: usernameCheck.username,
      name: cleanText(body.name, 100) || null,
      age_range: cleanText(body.ageRange, 40) || null,
      gender: cleanText(body.gender, 50) || null,
      country: cleanText(body.country, 100) || null,
      consent_status: true,
      consented_at: new Date().toISOString(),
      unsubscribed_at: null,
    }
    if (hasDatabase()) {
      const { error } = await createAdminClient().from('subscribers').upsert(row, { onConflict: 'email' })
      if (error) throw error
    } else developmentSubscribers.set(row.email, row)
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Membership could not be saved right now.' }, { status: 500 })
  }
}
