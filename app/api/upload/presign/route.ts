import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { S3_TYPES, s3Configured, newKey, presignPut, publicUrlFor, PRESIGN_SECONDS } from '@/lib/s3';

export const runtime = 'nodejs';

// Step 1 of a direct upload. The browser sends { filename, contentType } (and size, if known) and gets a 5-minute presigned PUT URL.
// The file itself goes from the browser straight to the storage bucket; it never passes through this server.
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Your role cannot upload media.' }, { status: 403 });
  if (!s3Configured()) return NextResponse.json({ error: 'Direct uploads are not set up.', fallback: true }, { status: 501 });
  if (!(await allow(`presign:${u.id}`, 200, 3600))) return NextResponse.json({ error: 'Upload limit reached. Try later.' }, { status: 429 });

  const b = await req.json().catch(() => null) as { filename?: unknown; contentType?: unknown; size?: unknown } | null;
  const contentType = typeof b?.contentType === 'string' ? b.contentType.split(';')[0].trim().toLowerCase() : '';
  const filename = typeof b?.filename === 'string' ? b.filename.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 200) : '';
  const type = S3_TYPES[contentType];
  if (!filename || !type) return NextResponse.json({ error: 'Only images (JPG, PNG, WebP, GIF) and videos (MP4, WebM) can be uploaded this way.' }, { status: 415 });
  let size: number | undefined;
  if (b?.size !== undefined) {
    size = Number(b.size);
    if (!Number.isInteger(size) || size <= 0) return NextResponse.json({ error: 'Invalid file size.' }, { status: 400 });
    if (size > type.max) return NextResponse.json({ error: `This ${type.kind} must be ${Math.round(type.max / 1048576)} MB or smaller.` }, { status: 413 });
  }
  const key = newKey(type.ext);
  await q("insert into upload_intents(key, user_id, content_type, size_bytes, filename, expires_at) values ($1, $2::uuid, $3, $4, $5, now() + interval '1 hour')", [key, u.id, contentType, size ?? null, filename]);
  const { uploadUrl, headers } = await presignPut(key, contentType, size);
  return NextResponse.json({ uploadUrl, publicUrl: publicUrlFor(key), key, headers, expiresIn: PRESIGN_SECONDS });
}
