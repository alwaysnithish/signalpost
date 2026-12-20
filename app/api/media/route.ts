import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { putObject } from '@/lib/storage';
import { makeVariants } from '@/lib/images';
import { detect, maxFor, cleanName } from '@/lib/files';
import { sanitizeSvg } from '@/lib/svg';

export const runtime = 'nodejs';

// Accepts images (JPG, PNG, WebP, GIF, SVG), video (MP4, WebM) and documents (PDF, DOC, DOCX, XLSX, PPTX).
// The type is decided from the file's own bytes, never from its name or the browser's claim. Anything else is refused.
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Your role cannot upload media.' }, { status: 403 });
  if (!(await allow(`media:${u.id}`, 60, 3600))) return NextResponse.json({ error: 'Upload limit reached. Try later.' }, { status: 429 });
  const fd = await req.formData().catch(() => null);
  const f = fd?.get('file');
  if (!(f instanceof File)) return NextResponse.json({ error: 'Choose a file.' }, { status: 400 });
  let buf: Buffer = Buffer.from(await f.arrayBuffer());
  const d = detect(buf, f.name);
  if (!d) return NextResponse.json({ error: 'Unsupported file. Use JPG, PNG, WebP, GIF, SVG, MP4, WebM, PDF, DOC, DOCX, XLSX or PPTX.' }, { status: 415 });
  const max = maxFor(d);
  if (buf.length === 0 || buf.length > max) return NextResponse.json({ error: `This ${d.kind === 'doc' ? 'document' : d.kind} must be ${Math.round(max / 1048576)} MB or smaller.` }, { status: 413 });
  if (d.mime === 'image/svg+xml') {
    const clean = sanitizeSvg(buf.toString('utf8'));
    if (!clean) return NextResponse.json({ error: 'This SVG could not be made safe.' }, { status: 422 });
    buf = Buffer.from(clean, 'utf8');
  }
  const alt = String(fd?.get('alt') ?? '').trim().slice(0, 200);
  const filename = cleanName(String(fd?.get('filename') || f.name));
  const base = randomBytes(16).toString('hex');
  const key = `${base}.${d.ext}`;
  const secs = Number(fd?.get('duration')), duration = d.kind === 'video' && Number.isInteger(secs) && secs > 0 && secs <= 86400 ? secs : null;
  const insert = (poster: string | null) => q<{ id: string }>(
    'insert into media_assets(uploaded_by, storage_key, mime, bytes, alt, filename, poster_id, duration_s) values ($1::uuid, $2, $3, $4, $5, $6, $7::uuid, $8) returning id',
    [u.id, key, d.mime, buf.length, alt || null, filename, poster, duration]);

  if (d.kind === 'doc') {
    await putObject(key, buf);
    const r = await insert(null);
    return NextResponse.json({ id: r[0].id, url: `/media/${r[0].id}`, name: filename, mime: d.mime, bytes: buf.length }, { status: 201 });
  }
  if (d.kind === 'video') {
    // Stored as uploaded: trimming and compression happen in the editor before upload. A poster (thumbnail) image can be linked.
    let poster: string | null = null;
    const pid = String(fd?.get('poster_id') ?? '');
    if (/^[0-9a-f-]{36}$/.test(pid) && (await q('select 1 from media_assets where id = $1::uuid and mime like \'image/%\'', [pid])).length) poster = pid;
    await putObject(key, buf);
    const r = await insert(poster);
    return NextResponse.json({ id: r[0].id, url: `/media/${r[0].id}`, poster_id: poster, bytes: buf.length }, { status: 201 });
  }
  // Images: store the original (SVG sanitized) and make optimized WebP/AVIF copies. GIF and SVG are served as-is at full size and as WebP thumbnails.
  const wm = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('watermark_enabled','watermark_text')").catch(() => []);
  const enabled = wm.find((x) => x.key === 'watermark_enabled')?.value !== false && d.mime !== 'image/svg+xml';
  const text = String(wm.find((x) => x.key === 'watermark_text')?.value ?? 'Raw Signal');
  let variants;
  try { variants = await makeVariants(buf, enabled ? text : null); }
  catch { return NextResponse.json({ error: 'This file could not be processed as an image.' }, { status: 422 }); }
  await putObject(key, buf);
  const r = await insert(null);
  for (const v of variants) {
    const vk = `${base}-${v.width}.${v.format}`;
    await putObject(vk, v.data);
    await q('insert into media_variants(media_id, width, format, storage_key, watermarked) values ($1::uuid, $2, $3, $4, $5)', [r[0].id, v.width, v.format, vk, v.watermarked]);
  }
  return NextResponse.json({ id: r[0].id, url: `/media/${r[0].id}`, bytes: buf.length }, { status: 201 });
}
