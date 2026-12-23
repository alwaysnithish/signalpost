import fs from 'node:fs';
import { connect, explain } from './dbclient.mjs';
const cmd = process.argv[2];
let c;
try { c = await connect(); }
catch (e) { console.error('Could not connect to the database:', explain(e, null)); console.error('  (' + (e.code ?? e.message) + ')'); process.exit(1); }
try {
  if (cmd === 'migrate') {
    await c.query('create table if not exists _migrations (name text primary key, applied_at timestamptz default now())');
    for (const f of fs.readdirSync('db/migrations').sort()) {
      if ((await c.query('select 1 from _migrations where name=$1', [f])).rowCount) continue;
      await c.query('begin');
      try { await c.query(fs.readFileSync(`db/migrations/${f}`, 'utf8')); await c.query('insert into _migrations(name) values($1)', [f]); await c.query('commit'); console.log('applied', f); }
      catch (e) { await c.query('rollback'); throw e; }
    }
  } else if (cmd === 'seed') {
    const cats = [['india','India','భారతదేశం'],['international','International','అంతర్జాతీయం'],['telangana','Telangana','తెలంగాణ'],['andhra-pradesh','Andhra Pradesh','ఆంధ్రప్రదేశ్'],['politics','Politics','రాజకీయాలు'],['business','Business','వ్యాపారం'],['technology','Technology','సాంకేతికం'],['sports','Sports','క్రీడలు'],['entertainment','Entertainment','వినోదం'],['viral','Viral','వైరల్']];
    for (const [i, [s, en, te]] of cats.entries())
      await c.query('insert into categories(slug,name_en,name_te,sort_order) values($1,$2,$3,$4) on conflict (slug) do nothing', [s, en, te, i]);
    const set = { digest_time: '21:00', timezone: 'Asia/Kolkata', digest_per_category: 10, brand_name: 'RawSignal', ai_enabled: false, ai_model: 'gemini-2.5-flash-lite', blocked_terms: [] };
    for (const [k, v] of Object.entries(set))
      await c.query('insert into settings(key,value) values($1,$2) on conflict (key) do nothing', [k, JSON.stringify(v)]);
    console.log('seeded categories and settings');
  } else if (cmd === 'size') {
    console.log('database size:', (await c.query('select pg_size_pretty(pg_database_size(current_database())) as s')).rows[0].s);
    console.table((await c.query('select relname, pg_size_pretty(pg_total_relation_size(relid)) as size from pg_catalog.pg_statio_user_tables order by pg_total_relation_size(relid) desc limit 10')).rows);
  } else if (cmd === 'orphans') {
    const r = await c.query("select m.id, m.storage_key, m.bytes from media_assets m where m.created_at < now() - interval '7 days' and not exists (select 1 from article_translations t where t.body_html like '%' || m.id::text || '%' or t.body_html like '%' || m.storage_key || '%' or coalesce(t.summary, '') like '%' || m.id::text || '%') and not exists (select 1 from articles a where a.cover_media_id = m.id) order by m.created_at limit 500");
    console.log('unused media older than 7 days:', r.rowCount, 'bytes:', r.rows.reduce((a, x) => a + Number(x.bytes), 0));
    if (process.argv[3] === '--delete') {
      const { S3Client, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      const s3 = new S3Client({ region: process.env.S3_REGION, endpoint: process.env.S3_ENDPOINT, forcePathStyle: true, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } });
      for (const row of r.rows) {
        if (/^uploads\\//.test(row.storage_key)) await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: row.storage_key })).catch((e) => console.warn('bucket delete failed', row.storage_key, e.name));
        await c.query('delete from media_assets where id = $1', [row.id]);
      }
      console.log('deleted', r.rowCount);
    } else console.log('Review the list, then run: node scripts/db.mjs orphans --delete');
  } else if (cmd === 'media-fix') {
    // After changing the CDN address (S3_PUBLIC_URL): point every media row and every post at the current address. Safe to run repeatedly.
    const base = (process.env.S3_PUBLIC_URL ?? '').trim().replace(/\/+$/, '');
    if (!base) { console.error('Set S3_PUBLIC_URL first.'); process.exit(1); }
    const KEY = /https:\/\/[a-z0-9.-]+(?::\d+)?\/(?:file\/[\w.-]+\/)?(uploads\/\d{4}\/\d{2}\/[0-9a-f]{32}\.(?:jpe?g|png|webp|gif|mp4|webm|svg|pdf|docx?|xlsx|pptx))/gi;
    const own = new URL(base).hostname;
    const fix = (t) => (t ?? '').replace(KEY, (m, key) => { const h = new URL(m).hostname.toLowerCase(); return /(\.backblazeb2\.com|\.workers\.dev|\.pages\.dev|\.r2\.dev|\.r2\.cloudflarestorage\.com)$/.test(h) || h === own ? `${base}/${key}` : m; });
    const m1 = await c.query("update media_assets set public_url = $1 || '/' || storage_key where storage_key like 'uploads/%' and public_url is distinct from $1 || '/' || storage_key", [base]);
    let n = 0;
    for (const row of (await c.query('select article_id, lang, body_html, summary from article_translations')).rows) {
      const b = fix(row.body_html), sm = fix(row.summary);
      if (b !== row.body_html || sm !== row.summary) { await c.query('update article_translations set body_html = $3, summary = $4 where article_id = $1 and lang = $2', [row.article_id, row.lang, b, sm]); n++; }
    }
    console.log('media rows re-pointed:', m1.rowCount, 'posts rewritten:', n);
  } else if (cmd === 'grant') {
    const [email, role] = [process.argv[3]?.toLowerCase(), process.argv[4]];
    const u = await c.query('select id from users where email=$1', [email]);
    if (!u.rowCount) { console.error('No such user. Register first.'); process.exit(1); }
    await c.query('insert into user_roles(user_id,role) values($1,$2) on conflict do nothing', [u.rows[0].id, role]);
    console.log('granted', role, 'to', email);
  } else if (cmd === 'cleanup') {
    const a = await c.query('delete from sessions where expires_at < now()');
    const b = await c.query("delete from auth_tokens where expires_at < now() - interval '1 day'");
    const r = await c.query("delete from rate_limits where window_start < now() - interval '1 day'");
    const e1 = await c.query("update analytics_events set ip_masked=null, ip_hash=null where at < now() - interval '30 days' and ip_masked is not null");
    const e2 = await c.query("delete from analytics_events where at < now() - interval '90 days'");
    const k = await c.query("delete from short_link_clicks where at < now() - interval '180 days'");
    await c.query("delete from ai_usage where created_at < now() - interval '90 days'");
    console.log('IPs wiped:', e1.rowCount, 'old events deleted:', e2.rowCount, 'old clicks deleted:', k.rowCount);
    console.log('deleted sessions:', a.rowCount, 'tokens:', b.rowCount, 'rate limits:', r.rowCount);
  } else console.log('usage: node scripts/db.mjs migrate|seed|size|grant <email> <role>|cleanup|orphans [--delete]|media-fix');
} finally { await c.end(); }
