import { NextResponse } from 'next/server'
import { getMemberSession } from '@/lib/member-auth'

const headers = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function POST() {
  const session = await getMemberSession()
  session.destroy()
  return NextResponse.json({ ok: true }, { headers })
}
