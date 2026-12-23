import { brandText } from '@/lib/brand';
import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { s3Configured } from '@/lib/s3';

export const dynamic = 'force-dynamic';
// What the upload component needs to know: is direct bucket upload set up, and should images carry the site watermark.
export async function GET() {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const s = await q<{ key: string; value: unknown }>("select key, value from settings where key in ('watermark_enabled','watermark_text')").catch(() => []);
  return NextResponse.json({ s3: s3Configured(), watermark: { enabled: s.find((x) => x.key === 'watermark_enabled')?.value !== false, text: brandText(s.find((x) => x.key === 'watermark_text')?.value) } });
}
