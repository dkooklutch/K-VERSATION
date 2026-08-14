import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { currentMember } from '@/lib/member-auth'
import { anonymousName, cleanText, hasDatabase, limited, requestKey } from '@/lib/security'

const developmentComments: Record<string, unknown>[] = []

export async function GET(req: NextRequest) {
  const contentId = req.nextUrl.searchParams.get('contentId')
  if (!contentId) return NextResponse.json([])
  if (hasDatabase()) {
    const { data } = await createAdminClient().from('comments').select('id,anonymous_name,body,created_at,is_pinned,is_official,subscriber_id').eq('content_id', contentId).eq('is_hidden', false).order('is_pinned', { ascending: false }).order('created_at')
    return NextResponse.json(data || [])
  }
  return NextResponse.json(developmentComments.filter(comment => comment.content_id === contentId))
}

export async function POST(req: NextRequest) {
  if (limited(requestKey(req.headers, 'comments'), 5, 60_000)) return NextResponse.json({ error: 'Please wait before commenting again.' }, { status: 429 })
  try {
    const input = await req.json()
    const body = cleanText(input.body, 1800)
    const contentId = cleanText(input.contentId, 100)
    if (body.length < 2 || !contentId) return NextResponse.json({ error: 'Write at least two characters.' }, { status: 400 })
    if (/https?:\/\/|\b(?:hate|kill)\b/i.test(body)) return NextResponse.json({ error: 'That comment needs revision before it can be published.' }, { status: 400 })
    const member = await currentMember()
    const row = {
      content_id: contentId,
      content_type: input.contentType === 'paper' ? 'paper' : 'conversation',
      anonymous_name: member?.username || anonymousName(),
      subscriber_id: member?.id || null,
      body,
      is_hidden: false,
      is_pinned: false,
      is_official: false,
    }
    let saved = { ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() }
    if (hasDatabase()) {
      const { data, error } = await createAdminClient().from('comments').insert(row).select('id,anonymous_name,body,created_at,content_id,content_type,is_hidden,is_pinned,is_official,subscriber_id').single()
      if (error) throw error
      if (data) saved = data
    } else developmentComments.push(saved)
    return NextResponse.json(saved)
  } catch (error) {
    console.error('comment submission failed', error)
    return NextResponse.json({ error: 'The comment could not be saved.' }, { status: 500 })
  }
}
