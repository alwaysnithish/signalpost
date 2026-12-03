import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { headers } from 'next/headers';
import { q } from '@/lib/db';
import { allow } from '@/lib/ratelimit';
import { putEvidence } from '@/lib/storage';

export const runtime = 'nodejs';
const MAX = 10 * 1024 * 1024;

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
// Evidence is private: it is stored outside the public media folder and only admins can download it.
export async function POST(req: NextRequest) {
  const ip = (headers().get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  if (!(await allow(`evid:${ip}`, 10, 3600))) return NextResponse.json({ error: 'Too many uploads. Try later.' }, { status: 429 });
  const fd = await req.formData().catch(() => null);
  const ref = String(fd?.get('case') ?? '').trim().toUpperCase();
  const email = String(fd?.get('email') ?? '').trim().toLowerCase();
  const f = fd?.get('file');
  if (!/^SP-C-[0-9A-F]{8}$/.test(ref) || !(f instanceof File)) return NextResponse.json({ error: 'Enter your case number and choose a file.' }, { status: 400 });
  const c = (await q<{ id: string }>('select id from support_requests where case_ref = $1 and contact_email = $2', [ref, email]))[0];
  if (!c) return NextResponse.json({ error: 'The case number and email do not match.' }, { status: 404 });
  if (f.size === 0 || f.size > MAX) return NextResponse.json({ error: 'Evidence must be 10 MB or smaller.' }, { status: 413 });
  const buf = Buffer.from(await f.arrayBuffer());
  const s = sniff(buf);
  if (!s) return NextResponse.json({ error: 'Upload a PDF, JPEG or PNG.' }, { status: 415 });
  const key = randomBytes(16).toString('hex') + '.' + s.ext;
  await putEvidence(key, buf);
  await q('insert into support_evidence(case_id, storage_key, mime, bytes) values ($1::uuid, $2, $3, $4)', [c.id, key, s.mime, buf.length]);
  return NextResponse.json({ ok: true }, { status: 201 });
}
