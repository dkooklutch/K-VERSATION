import { readFile } from 'node:fs/promises'
import process from 'node:process'
import pg from 'pg'

const { Client } = pg
const [record] = JSON.parse(await readFile(new URL('../data/conversations/todd-park-native-import.json', import.meta.url), 'utf8'))
if (!record || record.slug !== 'todd-park') throw new Error('The Todd Park import record is missing.')
if (/youtube|youtu\.be/i.test(JSON.stringify(record))) throw new Error('YouTube data is not allowed for Todd Park.')
if (/K-?VERSATION/i.test(record.title) || /[\u3131-\uD79D]/u.test(record.title)) throw new Error('The public title is not clean.')
if (/[—;]/.test(`${record.title} ${record.editorial_description}`)) throw new Error('Em dash or semicolon found in public copy.')
if (!record.editorial_description.startsWith('I had the opportunity to interview ')) throw new Error('Host introduction missing.')
if (!record.editorial_description.endsWith('I hope you enjoy.')) throw new Error('Closing sentence missing.')

const rawConnectionString = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!rawConnectionString || !supabaseUrl) throw new Error('Database and Supabase environment variables are required.')
const connectionUrl = new URL(rawConnectionString)
connectionUrl.searchParams.delete('sslmode')
const publicBase = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/kversation-media`
const client = new Client({ connectionString: connectionUrl.toString(), ssl: { rejectUnauthorized: false } })
await client.connect()

try {
  await client.query('begin')
  const videoUrl = `${publicBase}/${record.playlist_path}`
  const thumbnailUrl = `${publicBase}/${record.poster_path}`
  await client.query(`
    insert into conversations (
      slug,title,source_title,guest_name,guest_title,interviewer_name,host_name,subtitle,
      short_description,description,editorial_description,source_description,category,topic,
      media_source,video_provider,video_url,thumbnail_url,external_video_id,source_url,
      source_video_filename,source_video_sha256,duration_seconds,video_width,video_height,
      original_publication_date,display_date,captions_available,caption_tracks,comments_enabled,
      reactions_enabled,featured,homepage_visible,status,published_at,seo_title,seo_description,is_sample
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,null,$11,$12,
      'supabase','hosted',$13,$14,null,null,$15,$16,$17,$18,$19,$20,
      ($20::date + time '12:00') at time zone 'America/Los_Angeles',
      false,'[]'::jsonb,true,true,false,true,'published',now(),$2,$21,false
    )
    on conflict (slug) do update set
      title=excluded.title,source_title=excluded.source_title,guest_name=excluded.guest_name,
      guest_title=excluded.guest_title,interviewer_name=excluded.interviewer_name,
      host_name=excluded.host_name,subtitle=excluded.subtitle,
      short_description=excluded.short_description,description=excluded.description,
      editorial_description=excluded.editorial_description,category=excluded.category,
      topic=excluded.topic,media_source=excluded.media_source,video_provider=excluded.video_provider,
      video_url=excluded.video_url,thumbnail_url=excluded.thumbnail_url,external_video_id=null,
      source_url=null,source_video_filename=excluded.source_video_filename,
      source_video_sha256=excluded.source_video_sha256,duration_seconds=excluded.duration_seconds,
      video_width=excluded.video_width,video_height=excluded.video_height,
      original_publication_date=excluded.original_publication_date,display_date=excluded.display_date,
      captions_available=false,caption_tracks='[]'::jsonb,comments_enabled=true,
      reactions_enabled=true,homepage_visible=true,status='published',seo_title=excluded.seo_title,
      seo_description=excluded.seo_description,is_sample=false,updated_at=now()
  `, [
    record.slug, record.title, record.source_title, record.guest_name, record.guest_title,
    record.interviewer_name, record.host_name, record.subtitle, record.short_description,
    record.editorial_description, record.category, record.topic, videoUrl, thumbnailUrl,
    record.source_file, record.source_sha256, record.duration_seconds, record.video_width,
    record.video_height, record.original_publication_date, record.seo_description,
  ])

  const { rows: [row] } = await client.query(`
    select slug,title,original_publication_date::text as original_publication_date,
      video_provider,video_url,thumbnail_url,external_video_id,source_url,
      interviewer_name,host_name,status
    from conversations where slug=$1
  `, [record.slug])
  if (
    !row ||
    row.original_publication_date !== record.original_publication_date ||
    row.video_provider !== 'hosted' ||
    row.external_video_id !== null ||
    row.source_url !== null ||
    !row.video_url.includes('/kversation-media/video/conversations/todd-park/') ||
    !row.thumbnail_url.includes('/kversation-media/image/conversations/todd-park/') ||
    row.interviewer_name !== 'Daniel Koo' ||
    row.host_name !== 'Daniel Koo' ||
    row.status !== 'published'
  ) throw new Error('Post-import verification failed for Todd Park.')

  await client.query(`
    insert into audit_logs(action,entity_type,details)
    values('conversation.todd_park_native_import','conversation',$1::jsonb)
  `, [JSON.stringify({
    slug: record.slug,
    date: record.original_publication_date,
    date_precision: record.date_precision,
    storage_provider: 'supabase',
    video_provider: 'hosted',
    existing_engagement_preserved: true,
  })])
  await client.query('commit')
  console.log(JSON.stringify({
    imported: row.slug,
    date: row.original_publication_date,
    native_playback: true,
    existing_engagement_preserved: true,
  }, null, 2))
} catch (error) {
  try { await client.query('rollback') } catch {}
  throw error
} finally {
  await client.end()
}
