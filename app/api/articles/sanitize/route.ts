import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { sanitize } from '@/lib/sanitize';

// Used by the editor's preview so the preview shows exactly what readers will see.
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u || !u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  const b = await req.json().catch(() => null);
  const html = String(b?.html ?? '').slice(0, 200_000);
  return NextResponse.json({ html: sanitize(html) });
}
