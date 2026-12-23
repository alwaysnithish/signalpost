import { brandText } from '@/lib/brand';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { s3Configured, newKey, putObjectServer, publicUrlFor, deleteObject } from '@/lib/s3';
import { watermarkSvg } from '@/lib/images';
import { detect, maxFor, cleanName } from '@/lib/files';
import { sanitizeSvg } from '@/lib/svg';

export const runtime = 'nodejs';

// Server-side upload for the file types the browser's direct upload does not handle (SVG, PDF, Word, Excel, PowerPoint), and the fallback for any other file.
// Everything goes to the S3 bucket (Backblaze B2, served through Cloudflare). Nothing is written to this server's disk or to the database.
// The type is decided from the file's own bytes, never from its name or the browser's claim. Anything else is refused.
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Your role cannot upload media.' }, { status: 403 });
  if (!s3Configured()) return NextResponse.json({ error: 'File storage is not set up. Set the S3_* variables (see SETUP.md).' }, { status: 503 });
  if (!(await allow(`media:${u.id}`, 60, 3600))) return NextResponse.json({ error: 'Upload limit reached. Try later.' }, { status: 429 });
  const fd = await req.formData().catch(() => null);
  const f = fd?.get('file');
  if (!(f instanceof File)) return NextResponse.json({ error: 'Choose a file.' }, { status: 400 });
  let buf: Buffer = Buffer.from(await f.arrayBuffer());
  const d = detect(buf, f.name);
  if (!d) return NextResponse.json({ error: 'Unsupported file. Use JPG, PNG, WebP, GIF, SVG, MP4, WebM, PDF, DOC, DOCX, XLSX or PPTX.' }, { status: 415 });
  const max = maxFor(d);
  if (buf.length === 0 || buf.length > max) return NextResponse.json({ error: `This ${d.kind === 'doc' ? 'document' : d.kind} must be ${Math.round(max / 1048576)} MB or smaller.` }, { status: 413 });
  let mime = d.mime, ext = d.ext;
  if (d.mime === 'image/svg+xml') {
    const clean = sanitizeSvg(buf.toString('utf8'));
    if (!clean) return NextResponse.json({ error: 'This SVG could not be made safe.' }, { status: 422 });
    buf = Buffer.from(clean, 'utf8');
  } else if (d.kind === 'image' && d.mime !== 'image/gif') {
    // One optimized WebP (max 1600 px wide) with the site's photo credit; this is the file the CDN serves.
    const wm = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('watermark_enabled','watermark_text')").catch(() => []);
    const text = brandText(wm.find((x) => x.key === 'watermark_text')?.value);
    try {
      const { data, info } = await sharp(buf, { failOn: 'error' }).rotate().resize({ width: 1600, withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
      const marked = wm.find((x) => x.key === 'watermark_enabled')?.value !== false ? await sharp(data).composite([{ input: watermarkSvg(info.width, info.height, text), gravity: 'southeast' }]).toBuffer() : data;
      buf = await sharp(marked).webp({ quality: 82 }).toBuffer(); mime = 'image/webp'; ext = 'webp';
    } catch { return NextResponse.json({ error: 'This file could not be processed as an image.' }, { status: 422 }); }
  }
  const alt = String(fd?.get('alt') ?? '').trim().slice(0, 200);
  const filename = cleanName(String(fd?.get('filename') || f.name));
  const key = newKey(ext);
  const secs = Number(fd?.get('duration')), duration = d.kind === 'video' && Number.isInteger(secs) && secs > 0 && secs <= 86400 ? secs : null;
  let poster: string | null = null;
  const pid = String(fd?.get('poster_id') ?? '');
  if (d.kind === 'video' && /^[0-9a-f-]{36}$/.test(pid) && (await q("select 1 from media_assets where id = $1::uuid and mime like 'image/%'", [pid])).length) poster = pid;

  try {
    await putObjectServer(key, buf, mime, d.kind === 'doc' ? { disposition: `attachment; filename*=UTF-8''${encodeURIComponent(filename)}` } : {});
  } catch (e) {
    console.error('api/media: bucket upload failed', e);
    return NextResponse.json({ error: 'The file could not be saved to storage. Try again, or ask the admin to run /api/admin/upload-check.' }, { status: 502 });
  }
  const url = publicUrlFor(key);
  try {
    const r = await q<{ id: string }>(
      `insert into media_assets(uploaded_by, storage_key, mime, bytes, alt, filename, poster_id, public_url, storage, duration_s)
       values ($1::uuid, $2, $3, $4, $5, $6, $7::uuid, $8, 's3', $9) returning id`, [u.id, key, mime, buf.length, alt || null, filename, poster, url, duration]);
    return NextResponse.json({ id: r[0].id, url, publicUrl: url, name: filename, mime, bytes: buf.length, poster_id: poster }, { status: 201 });
  } catch (e) {
    await deleteObject(key); // do not leave an orphan in the bucket
    throw e;
  }
}
