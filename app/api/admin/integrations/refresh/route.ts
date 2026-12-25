import { NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { refreshIntegrations } from '@/lib/integrations';

// Called by the Integrations form right after a save, so the new connections show on the live site immediately.
export async function POST() {
  const u = await getUser();
  if (!u || !u.roles.includes('admin')) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  refreshIntegrations();
  return NextResponse.json({ ok: true });
}
