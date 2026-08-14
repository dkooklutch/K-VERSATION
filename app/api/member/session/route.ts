import { NextResponse } from 'next/server'
import { currentMember } from '@/lib/member-auth'

export const dynamic = 'force-dynamic'
export const revalidate = 0
const headers = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function GET() {
  return NextResponse.json({ member: await currentMember() }, { headers })
}
