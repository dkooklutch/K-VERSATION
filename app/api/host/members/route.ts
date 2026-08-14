import { NextRequest, NextResponse } from 'next/server'
import { hostAuthorized } from '@/lib/host-api'
import { createAdminClient } from '@/lib/supabase/admin'
import { hasDatabase } from '@/lib/security'

export const dynamic = 'force-dynamic'
export const revalidate = 0
const headers = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function GET() {
  if (!await hostAuthorized()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers })
  if (!hasDatabase()) return NextResponse.json({ error: 'Connect the production database first.' }, { status: 503, headers })
  const { data, error } = await createAdminClient()
    .from('subscribers')
    .select('id,email,username,name,age_range,gender,country,consent_status,consented_at,joined_at,unsubscribed_at,account_created_at,last_login_at')
    .order('joined_at', { ascending: false })
  if (error) return NextResponse.json({ error: 'Subscriber records could not be loaded.' }, { status: 500, headers })
  const members = data || []
  return NextResponse.json({
    members,
    active: members.filter(member => member.consent_status && !member.unsubscribed_at).length,
    accounts: members.filter(member => member.account_created_at).length,
    total: members.length,
    refreshedAt: new Date().toISOString(),
  }, { headers })
}

export async function PATCH(req: NextRequest) {
  if (!await hostAuthorized()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers })
  if (!hasDatabase()) return NextResponse.json({ error: 'Connect the production database first.' }, { status: 503, headers })
  try {
    const { id, action } = await req.json()
    if (!/^[0-9a-f-]{36}$/i.test(String(id)) || action !== 'unsubscribe') return NextResponse.json({ error: 'Invalid member action.' }, { status: 400, headers })
    const db = createAdminClient()
    const { data: previous, error: readError } = await db.from('subscribers').select('*').eq('id', id).single()
    if (readError) throw readError
    const unsubscribedAt = new Date().toISOString()
    const { error } = await db.from('subscribers').update({ unsubscribed_at: unsubscribedAt }).eq('id', id)
    if (error) throw error
    await db.from('audit_logs').insert({ action: 'subscriber.unsubscribe', entity_type: 'subscriber', entity_id: id, previous_value: previous, new_value: { unsubscribed_at: unsubscribedAt } })
    return NextResponse.json({ ok: true }, { headers })
  } catch {
    return NextResponse.json({ error: 'The subscriber could not be updated.' }, { status: 500, headers })
  }
}
