import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cleanText, hasDatabase, limited, requestKey, validEmail } from '@/lib/security'
import { saveMemberSession, verifyMemberPassword } from '@/lib/member-auth'

const headers = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function POST(req: NextRequest) {
  if (limited(requestKey(req.headers, 'member-login'), 8, 15 * 60_000)) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429, headers })
  if (!hasDatabase()) return NextResponse.json({ error: 'Membership is temporarily unavailable.' }, { status: 503, headers })
  try {
    const body = await req.json()
    const identifier = cleanText(body.identifier, 254)
    if (!identifier || typeof body.password !== 'string') return NextResponse.json({ error: 'Enter your email or username and password.' }, { status: 400, headers })
    const query = createAdminClient().from('subscribers').select('id,email,username,password_hash,unsubscribed_at')
    const { data, error } = validEmail(identifier)
      ? await query.eq('email', identifier.toLowerCase()).maybeSingle()
      : await query.eq('username', identifier).maybeSingle()
    if (error) throw error
    if (!data?.password_hash || !data.username || !verifyMemberPassword(body.password, data.password_hash)) return NextResponse.json({ error: 'The login details were not accepted.' }, { status: 401, headers })
    await createAdminClient().from('subscribers').update({ last_login_at: new Date().toISOString() }).eq('id', data.id)
    await saveMemberSession({ id: data.id, email: data.email, username: data.username })
    return NextResponse.json({ ok: true, member: { id: data.id, email: data.email, username: data.username } }, { headers })
  } catch (error) {
    console.error('member login failed', error)
    return NextResponse.json({ error: 'Login is unavailable.' }, { status: 500, headers })
  }
}
