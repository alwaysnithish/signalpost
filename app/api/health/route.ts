import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { s3Configured } from '@/lib/s3';

export const dynamic = 'force-dynamic';

// For the host's health check (Render: Health Check Path = /api/health) and for uptime monitors.
export async function GET() {
  const t0 = Date.now();
  const db = await q<{ n: number }>('select 1 as n').then(() => true).catch(() => false);
  const store = await q<{ n: number }>('select count(*)::int as n from storage_blobs').then((r) => r[0]?.n ?? 0).catch(() => -1);
  const body = {
    ok: db, db, ms: Date.now() - t0,
    media: { mode: s3Configured() ? 's3 + database' : process.env.MEDIA_STORE === 'disk' ? 'disk only (lost on redeploy unless MEDIA_DIR is a persistent volume)' : 'database', filesInDatabase: store },
  };
  return NextResponse.json(body, { status: db ? 200 : 503, headers: { 'cache-control': 'no-store' } });
}
