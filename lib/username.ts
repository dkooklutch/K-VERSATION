import { cleanText } from '@/lib/security'

const blockedUsername = /^(?:fuck(?:er|ing|ed|head|face|you)?|shit(?:ty|head)?|bitch(?:es)?|cunt|asshole|dick(?:head)?|pussy|porn|hentai|nazi|retard(?:ed)?|faggot|nigger)s?\d*$/i
const leetspeak: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' }

export function usernameResult(value: unknown) {
  const username = cleanText(value, 40)
  if (!username) return { username: null, error: null }
  if (username.length < 2) return { username: null, error: 'Username must be at least 2 characters.' }
  const normalized = username
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[013457@$]/g, character => leetspeak[character] || character)
  const words = normalized.split(/[^a-z]+/).filter(Boolean)
  const compact = words.join('')
  if (words.some(word => blockedUsername.test(word)) || blockedUsername.test(compact)) {
    return { username: null, error: 'Choose a different username.' }
  }
  return { username, error: null }
}
