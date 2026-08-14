import { randomBytes, scryptSync } from 'crypto'
import { cookies } from 'next/headers'
import { getIronSession } from 'iron-session'
import { MemberSession, memberSessionOptions } from '@/lib/session'
import { safeEqual } from '@/lib/security'

export function hashMemberPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `scrypt$${salt}$${scryptSync(password, salt, 32).toString('hex')}`
}

export function verifyMemberPassword(password: string, encoded: string) {
  const [scheme, salt, expected] = encoded.split('$')
  if (scheme !== 'scrypt' || !salt || !expected) return false
  return safeEqual(scryptSync(password, salt, 32).toString('hex'), expected)
}

export async function getMemberSession() {
  return getIronSession<MemberSession>(await cookies(), memberSessionOptions)
}

export async function currentMember() {
  const session = await getMemberSession()
  if (!session.isMember || !session.memberId || !session.username || !session.email) return null
  return { id: session.memberId, username: session.username, email: session.email }
}

export async function saveMemberSession(member: { id: string; username: string; email: string }) {
  const session = await getMemberSession()
  session.isMember = true
  session.memberId = member.id
  session.username = member.username
  session.email = member.email
  session.authenticatedAt = Date.now()
  await session.save()
}
