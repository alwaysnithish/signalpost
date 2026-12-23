import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { detect, cleanName } from '@/lib/files';
import { S3_TYPES, deleteObject, publicUrlFor, verifyObject, readHeadSafe, s3ErrorInfo } from '@/lib/s3';

export const runtime = 'nodejs';

// Step 3 of a direct upload: after the browser's PUT succeeded, register the file in the database.
// The stored object is checked first (size, type, and the file's own first bytes). A file that is not what it claims is deleted.
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const b = await req.json().catch(() => null) as { key?: unknown; alt?: unknown; filename?: unknown; poster_id?: unknown; duration?: unknown } | null;
  const key = typeof b?.key === 'string' ? b.key : '';
  const intent = (await q<{ content_type: string; size_bytes: string | null; filename: string | null; completed_at: string | null }>(
    'select content_type, size_bytes, filename, completed_at from upload_intents where key = $1 and user_id = $2::uuid and expires_at > now()', [key, u.id]))[0];
  if (!intent) return NextResponse.json({ error: 'Unknown or expired upload.' }, { status: 404 });
  const publicUrl = publicUrlFor(key);
  if (intent.completed_at) {
    const done = (await q<{ id: string }>('select id from media_assets where storage_key = $1', [key]))[0];
    if (done) return NextResponse.json({ id: done.id, url: publicUrl, publicUrl });
  }
  const type = S3_TYPES[intent.content_type];
  let versionId: string | undefined; // Backblaze keeps versions: delete this one to remove the data, not just hide it
  const reject = async (error: string, status = 422) => { await deleteObject(key, versionId); await q('delete from upload_intents where key = $1', [key]); return NextResponse.json({ error }, { status }); };
  let head: { size: number; type: string; versionId?: string; via: 's3' | 'cdn' };
  try { head = await verifyObject(key); }
  catch (e) {
    const info = s3ErrorInfo(e);
    console.error('upload/complete: could not confirm the object', key, info);
    // 403 = the server's key may not read this bucket; 404/NoSuchKey = the browser's upload really did not land (wrong bucket, blocked PUT, expired link).
    if (info.status === 403) return NextResponse.json({ error: 'The upload reached storage but the server was not allowed to confirm it. Ask the admin to run the storage check (/api/admin/upload-check).', detail: info }, { status: 502 });
    return NextResponse.json({ error: 'The file did not arrive in storage. Try uploading again.', detail: info }, { status: 409 });
  }
  versionId = head.versionId;
  if (!type || head.size <= 0 || head.size > type.max || (intent.size_bytes && Number(intent.size_bytes) !== head.size)) return reject('The uploaded file has the wrong size.');
  if (head.type && head.type.split(';')[0].trim().toLowerCase() !== intent.content_type) return reject('The uploaded file has the wrong type.');
  const real = detect(await readHeadSafe(key).catch(() => new Uint8Array()), `x.${type.ext}`);
  if (!real || real.mime !== intent.content_type) return reject('This file is not a real ' + intent.content_type.split('/')[1].toUpperCase() + ' file.');

  const alt = typeof b?.alt === 'string' ? b.alt.trim().slice(0, 200) : '';
  const filename = cleanName(typeof b?.filename === 'string' && b.filename ? b.filename : intent.filename ?? 'file');
  let poster: string | null = null;
  const pid = typeof b?.poster_id === 'string' ? b.poster_id : '';
  if (type.kind === 'video' && /^[0-9a-f-]{36}$/.test(pid) && (await q("select 1 from media_assets where id = $1::uuid and mime like 'image/%'", [pid])).length) poster = pid;
  const secs = Number(b?.duration), duration = type.kind === 'video' && Number.isInteger(secs) && secs > 0 && secs <= 86400 ? secs : null;
  const row = await q<{ id: string }>(
    `insert into media_assets(uploaded_by, storage_key, mime, bytes, alt, filename, poster_id, public_url, storage, duration_s)
     values ($1::uuid, $2, $3, $4, $5, $6, $7::uuid, $8, 's3', $9) returning id`, [u.id, key, intent.content_type, head.size, alt || null, filename, poster, publicUrl, duration]);
  await q('update upload_intents set completed_at = now() where key = $1', [key]);
  return NextResponse.json({ id: row[0].id, url: publicUrl, publicUrl, bytes: head.size, poster_id: poster }, { status: 201 });
}
