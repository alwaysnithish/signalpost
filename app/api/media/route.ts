import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { putObject } from '@/lib/storage';
import { makeVariants } from '@/lib/images';

export const runtime = 'nodejs';
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_VIDEO = Number(process.env.MAX_VIDEO_MB || 50) * 1024 * 1024;

// Compare the first bytes of the file with a known signature. Plain byte checks avoid Buffer type conflicts.
const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...Array.from(b.slice(from, to)));

function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (ascii(b, 4, 8) === 'ftyp') return { mime: 'video/mp4', ext: 'mp4' };
  if (startsWith(b, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: 'video/webm', ext: 'webm' };
  return null;
}
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Your role cannot upload media.' }, { status: 403 });
  if (!(await allow(`media:${u.id}`, 30, 3600))) return NextResponse.json({ error: 'Upload limit reached. Try later.' }, { status: 429 });
  const fd = await req.formData().catch(() => null);
  const f = fd?.get('file');
  if (!(f instanceof File)) return NextResponse.json({ error: 'Choose a file.' }, { status: 400 });
  const buf = Buffer.from(await f.arrayBuffer());
  const s = sniff(buf);
  if (!s) return NextResponse.json({ error: 'Only JPEG, PNG, WebP images, or MP4 and WebM videos are accepted.' }, { status: 415 });
  const isVideo = s.mime.startsWith('video/');
  const max = isVideo ? MAX_VIDEO : MAX_IMAGE;
  if (buf.length === 0 || buf.length > max) return NextResponse.json({ error: `This file must be ${Math.round(max / 1048576)} MB or smaller.` }, { status: 413 });
  const alt = String(fd?.get('alt') ?? '').trim().slice(0, 200);
  const base = randomBytes(16).toString('hex');
  const key = `${base}.${s.ext}`;

  if (isVideo) {
    // Videos are stored as uploaded. No transcoding (it costs money); keep files short and small.
    await putObject(key, buf);
    const r = await q<{ id: string }>('insert into media_assets(uploaded_by, storage_key, mime, bytes, alt) values ($1::uuid, $2, $3, $4, $5) returning id', [u.id, key, s.mime, buf.length, alt || null]);
    return NextResponse.json({ id: r[0].id, url: `/media/${r[0].id}` }, { status: 201 });
  }

  const wm = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('watermark_enabled','watermark_text')").catch(() => []);
  const enabled = wm.find((x) => x.key === 'watermark_enabled')?.value !== false;
  const text = String(wm.find((x) => x.key === 'watermark_text')?.value ?? 'SignalPost');
  let variants;
  try { variants = await makeVariants(buf, enabled ? text : null); }
  catch { return NextResponse.json({ error: 'This file could not be processed as an image.' }, { status: 422 }); }
  await putObject(key, buf);
  const r = await q<{ id: string }>('insert into media_assets(uploaded_by, storage_key, mime, bytes, alt) values ($1::uuid, $2, $3, $4, $5) returning id', [u.id, key, s.mime, buf.length, alt || null]);
  for (const v of variants) {
    const vk = `${base}-${v.width}.${v.format}`;
    await putObject(vk, v.data);
    await q('insert into media_variants(media_id, width, format, storage_key, watermarked) values ($1::uuid, $2, $3, $4, $5)', [r[0].id, v.width, v.format, vk, v.watermarked]);
  }
  return NextResponse.json({ id: r[0].id, url: `/media/${r[0].id}` }, { status: 201 });
}
