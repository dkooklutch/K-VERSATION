import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { createClient } from '@supabase/supabase-js'

const localRoot = process.env.KV_HLS_ROOT || '/private/tmp/kv-native-hls-new'
const bucket = 'kversation-media'
const [record] = JSON.parse(await readFile(new URL('../data/conversations/todd-park-native-import.json', import.meta.url), 'utf8'))
if (!record || record.slug !== 'todd-park') throw new Error('The Todd Park import record is missing.')

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function retry(action, label) {
  let last
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      return await action()
    } catch (error) {
      last = error
      if (attempt < 4) await new Promise(resolve => setTimeout(resolve, 500 * attempt))
    }
  }
  throw new Error(`${label}: ${last instanceof Error ? last.message : String(last)}`)
}

const directory = path.join(localRoot, record.slug)
const files = (await readdir(directory)).sort()
const uploads = files.map(file => ({
  local: path.join(directory, file),
  remote: `video/conversations/${record.slug}/native-v1/${file}`,
  contentType: file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t',
}))
uploads.push({
  local: path.join(localRoot, `${record.slug}-poster.jpg`),
  remote: record.poster_path,
  contentType: 'image/jpeg',
})

let completed = 0
const queue = [...uploads]
async function worker() {
  while (queue.length) {
    const item = queue.shift()
    if (!item) return
    const body = await readFile(item.local)
    await retry(async () => {
      const { error } = await db.storage.from(bucket).upload(item.remote, body, {
        contentType: item.contentType,
        cacheControl: item.contentType.includes('mpegurl') ? '60' : '31536000',
        upsert: true,
      })
      if (error) throw error
    }, item.remote)
    completed += 1
    if (completed % 20 === 0 || completed === uploads.length) console.log(`Uploaded ${completed}/${uploads.length}`)
  }
}
await Promise.all(Array.from({ length: 6 }, () => worker()))

const source = await stat(record.source_path)
if (source.size !== record.source_bytes) throw new Error('The Todd Park source file size changed.')
const playlistUrl = db.storage.from(bucket).getPublicUrl(record.playlist_path).data.publicUrl
const posterUrl = db.storage.from(bucket).getPublicUrl(record.poster_path).data.publicUrl
const [playlist, poster] = await Promise.all([
  fetch(playlistUrl, { cache: 'no-store' }),
  fetch(posterUrl, { cache: 'no-store' }),
])
if (!playlist.ok || !(await playlist.text()).includes('#EXTM3U')) throw new Error('Playlist verification failed for Todd Park.')
if (!poster.ok || !poster.headers.get('content-type')?.startsWith('image/')) throw new Error('Poster verification failed for Todd Park.')

console.log(JSON.stringify({
  uploaded: uploads.length,
  conversation: record.slug,
  storage_provider: 'supabase',
  video_provider: 'hosted',
}, null, 2))
