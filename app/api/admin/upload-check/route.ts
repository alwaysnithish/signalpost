import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { s3Diagnose } from '@/lib/s3';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Admin only. Uploads a 64 KB test file to the bucket, reads it back through the public address, tests a byte-range request (needed for video seeking)
// and the bucket's CORS rule, then deletes it. Open /api/admin/upload-check while signed in as an admin.
export async function GET(req: NextRequest) {
  const u = await getUser();
  if (!u || !u.roles.includes('admin')) return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  const origin = req.headers.get('origin') ?? `${req.nextUrl.protocol}//${req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host}`;
  const checks = await s3Diagnose(origin);
  return NextResponse.json({ ok: checks.every((c) => c.ok), origin, checks }, { headers: { 'cache-control': 'no-store' } });
}
