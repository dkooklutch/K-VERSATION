import { readFile } from 'node:fs/promises'
import process from 'node:process'
import pg from 'pg'

const { Client } = pg
const records = JSON.parse(await readFile(new URL('../data/conversations/spring-2026-native-import.json', import.meta.url), 'utf8'))
if (!Array.isArray(records) || records.length !== 2) throw new Error('The spring native import must contain exactly two records.')
if (new Set(records.map(record => record.slug)).size !== 2) throw new Error('The spring native import contains duplicate slugs.')
for (const record of records) {
  if (record.video_provider === 'youtube' || /youtube|youtu\.be/i.test(JSON.stringify(record))) {
    throw new Error(`YouTube data is not allowed for ${record.slug}.`)
  }
  if (/K-?VERSATION/i.test(record.title) || /[\u3131-\uD79D]/u.test(record.title)) {
    throw new Error(`Public title is not clean for ${record.slug}.`)
  }
  if (/[—;]/.test(`${record.title} ${record.editorial_description}`)) {
    throw new Error(`Em dash or semicolon found in public copy for ${record.slug}.`)
  }
  if (!record.editorial_description.startsWith('I had the opportunity to interview ')) {
    throw new Error(`Host introduction missing for ${record.slug}.`)
  }
  if (!record.editorial_description.endsWith('I hope you enjoy.')) {
    throw new Error(`Closing sentence missing for ${record.slug}.`)
  }
  if (record.comments?.length !== 3) throw new Error(`Exactly three seeded comments are required for ${record.slug}.`)
}

const rawConnectionString = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!rawConnectionString || !supabaseUrl) throw new Error('Database and Supabase environment variables are required.')
const connectionUrl = new URL(rawConnectionString)
connectionUrl.searchParams.delete('sslmode')
const publicBase = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/kversation-media`
const commentNames = [
  'K-VERSATION Listener 392',
  'K-VERSATION Listener 518',
  'K-VERSATION Listener 743',
]

const client = new Client({ connectionString: connectionUrl.toString(), ssl: { rejectUnauthorized: false } })
await client.connect()

try {
  await client.query('begin')
  const slugs = records.map(record => record.slug)
  const { rows: before } = await client.query(`
    select c.id,c.slug,
      (select count(*) from analytics_events a where a.content_type='conversation'
        and a.content_id in (c.id::text,c.slug))::int as analytics,
      (select count(*) from reactions r where r.content_type='conversation'
        and r.content_id in (c.id::text,c.slug))::int as reactions,
      (select count(*) from comments m where m.content_type='conversation'
        and m.content_id in (c.id::text,c.slug))::int as comments
    from conversations c where c.slug=any($1::text[])
  `, [slugs])
  const beforeBySlug = new Map(before.map(row => [row.slug, row]))

  for (const record of records) {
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
    for (const [index, body] of record.comments.entries()) {
      await client.query(`
        insert into comments (
          content_id,content_type,anonymous_name,body,is_hidden,is_pinned,is_official,created_at,updated_at
        )
        select c.id::text,'conversation',$2,$3,false,false,false,
          now() - (($4::int + 1) * interval '9 hours'),
          now() - (($4::int + 1) * interval '9 hours')
        from conversations c
        where c.slug=$1 and not exists (
          select 1 from comments existing
          where existing.content_type='conversation'
            and existing.content_id in (c.id::text,c.slug)
            and existing.body=$3
        )
      `, [record.slug, commentNames[index], body, index])
    }
  }

  const { rows: after } = await client.query(`
    select c.id,c.slug,c.title,c.original_publication_date::text as original_publication_date,
      c.video_provider,c.video_url,c.thumbnail_url,c.external_video_id,c.source_url,
      c.source_video_filename,c.interviewer_name,c.host_name,c.featured,c.status,
      (select count(*) from analytics_events a where a.content_type='conversation'
        and a.content_id in (c.id::text,c.slug))::int as analytics,
      (select count(*) from reactions r where r.content_type='conversation'
        and r.content_id in (c.id::text,c.slug))::int as reactions,
      (select count(*) from comments m where m.content_type='conversation'
        and m.content_id in (c.id::text,c.slug))::int as comments
    from conversations c where c.slug=any($1::text[])
    order by c.original_publication_date desc
  `, [slugs])
  if (after.length !== 2 || after[0]?.slug !== 'heejung-and-ali') throw new Error('Spring import order verification failed.')
  for (const row of after) {
    const record = records.find(item => item.slug === row.slug)
    const previous = beforeBySlug.get(row.slug)
    if (
      !record ||
      row.original_publication_date !== record.original_publication_date ||
      row.video_provider !== 'hosted' ||
      row.external_video_id !== null ||
      row.source_url !== null ||
      !row.video_url.includes('/kversation-media/video/conversations/') ||
      !row.thumbnail_url.includes('/kversation-media/image/conversations/') ||
      row.interviewer_name !== 'Daniel Koo' ||
      row.host_name !== 'Daniel Koo' ||
      row.status !== 'published'
    ) throw new Error(`Post-import verification failed for ${row.slug}.`)
    if (previous) {
      if (row.analytics !== previous.analytics || row.reactions !== previous.reactions) {
        throw new Error(`Existing engagement changed for ${row.slug}.`)
      }
      if (row.comments !== previous.comments && row.comments !== previous.comments + 3) {
        throw new Error(`Comment preservation failed for ${row.slug}.`)
      }
    } else if (row.comments !== 3) {
      throw new Error(`Seeded comments are missing for ${row.slug}.`)
    }
  }

  await client.query(`
    insert into audit_logs(action,entity_type,details)
    values('conversation.spring_2026_native_import','conversation',$1::jsonb)
  `, [JSON.stringify({
    count: 2,
    slugs,
    dates: Object.fromEntries(records.map(record => [record.slug, {
      value: record.original_publication_date,
      precision: record.date_precision,
      basis: record.date_basis,
    }])),
    storage_provider: 'supabase',
    video_provider: 'hosted',
    seeded_comments: 6,
    existing_engagement_preserved: true,
  })])
  await client.query('commit')
  console.log(JSON.stringify({
    imported: after.length,
    order: after.map(row => row.slug),
    dates: Object.fromEntries(after.map(row => [row.slug, row.original_publication_date])),
    native_playback: true,
    seeded_comments: after.reduce((sum, row) => sum + row.comments, 0),
    existing_engagement_preserved: true,
  }, null, 2))
} catch (error) {
  try { await client.query('rollback') } catch {}
  throw error
} finally {
  await client.end()
}
