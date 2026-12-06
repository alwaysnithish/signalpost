import { NextResponse } from 'next/server';
import { activeBreaking } from '@/lib/breaking';

export const dynamic = 'force-dynamic';
export async function GET() {
  return NextResponse.json({ breaking: await activeBreaking() }, { headers: { 'cache-control': 'no-store' } });
}
