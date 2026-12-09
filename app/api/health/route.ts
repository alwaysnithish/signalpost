import { NextResponse } from 'next/server';
import { q, dbInfo } from '@/lib/db';
import { explainDbError } from '@/lib/dbConfig';

export const dynamic = 'force-dynamic';
// GET /api/health: is the database reachable? Shows the driver, whether a proxy is used, and a plain-language hint when it fails.
export async function GET() {
  const t0 = Date.now();
  try {
    await q('select 1');
    const i = await dbInfo();
    return NextResponse.json({ ok: true, driver: i.driver, proxy: i.proxy, ms: Date.now() - t0 });
  } catch (err) {
    const i = await dbInfo().catch(() => ({ driver: 'unknown', proxy: null as string | null }));
    return NextResponse.json({ ok: false, driver: i.driver, proxy: i.proxy, hint: explainDbError(err, i.proxy),
      ...(process.env.NODE_ENV !== 'production' ? { error: String((err as Error)?.message ?? err) } : {}) }, { status: 503 });
  }
}
