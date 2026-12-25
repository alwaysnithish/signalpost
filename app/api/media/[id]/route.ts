import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { s3Configured, purgeObject } from '@/lib/s3';

const UUID = /^[0-9a-f-]{36}$/;
type Row = { id: string; storage_key: string; uploaded_by: string | null; poster_id: string | null };

/** Where a file is used: posts whose text contains it, posts that use it as their cover, live updates. */
async function usageOf(id: string, url: string | null) {
  const r = await q<{ n: number }>(
    `select (
        (select count(*) from article_translations t where t.body_html like '%' || $1 || '%' or ($2::text is not null and t.body_html like '%' || $2 || '%'))
      + (select count(*) from articles a where a.cover_media_id = $1::uuid or a.cover_media_id in (select poster_id from media_assets where id = $1::uuid))
      + (select count(*) from live_updates u where u.media_id = $1::uuid)
     )::int as n`, [id, url]);
  return r[0]?.n ?? 0;
}

// Delete an upload from the library: the bucket (all versions), its resized copies, and the database rows.
// A file that a post still shows is refused unless the request says ?force=1, so a picture is never pulled out of a live story by accident.
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u || !u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const m = (await q<Row & { public_url: string | null }>('select id, storage_key, uploaded_by, poster_id, public_url from media_assets where id = $1::uuid', [params.id]))[0];
  if (!m) return NextResponse.json({ error: 'Already deleted.' }, { status: 404 });
  const senior = u.roles.some((r) => ['editor', 'publisher', 'admin'].includes(r));
  if (!senior && m.uploaded_by !== u.id) return NextResponse.json({ error: 'You can only delete your own uploads.' }, { status: 403 });
  const used = await usageOf(m.id, m.public_url);
  if (used > 0 && req.nextUrl.searchParams.get('force') !== '1') return NextResponse.json({ error: `This file is used in ${used} place${used === 1 ? '' : 's'}.`, used }, { status: 409 });

  // The file, its video thumbnail (when nothing else uses it) and every resized copy.
  const keys: string[] = [m.storage_key];
  const vars = await q<{ storage_key: string }>('select storage_key from media_variants where media_id = $1::uuid', [m.id]);
  keys.push(...vars.map((v) => v.storage_key));
  const ids = [m.id];
  if (m.poster_id) {
    const other = await q('select 1 from media_assets where poster_id = $1::uuid and id <> $2::uuid limit 1', [m.poster_id, m.id]);
    const p = (await q<{ storage_key: string }>('select storage_key from media_assets where id = $1::uuid', [m.poster_id]))[0];
    if (!other.length && p) { keys.push(p.storage_key); ids.push(m.poster_id); }
  }
  let failed = 0;
  const failedKeys: string[] = [];

  if (s3Configured()) {
    for (const k of keys) {
      if (/^uploads\//.test(k) && !(await purgeObject(k))) {
        failed++;
        failedKeys.push(k);
      }
    }
  }

  if (failed > 0) {
    return NextResponse.json({
      error: `${failed} bucket object(s) could not be deleted. Database records were preserved.`,
      failedKeys,
    }, { status: 502 });
  }

  await q(
    "delete from storage_blobs where bucket = 'media' and key = any($1::text[])",
    [keys]
  );
  await q('update articles set cover_media_id = null where cover_media_id = any($1::uuid[])', [ids]);
  await q('update media_assets set poster_id = null where poster_id = any($1::uuid[])', [ids]);
  await q('delete from media_assets where id = any($1::uuid[])', [ids]);
  await audit(u.id, 'media.delete', m.id, { used, failedBucketDeletes: failed });
  return NextResponse.json({ ok: true, bucketWarning: failed ? `${failed} file(s) could not be removed from the bucket. Check the bucket key's delete permission.` : undefined });
}
