import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { getObject, safeKey } from '@/lib/storage';

// Originals: staff only, never cached publicly.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u || !u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return new NextResponse('Forbidden', { status: 403 });
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return new NextResponse('Not found', { status: 404 });
  const a = (await q<{ storage_key: string; mime: string }>('select storage_key, mime from media_assets where id = $1::uuid', [params.id]))[0];
  if (!a || !safeKey(a.storage_key)) return new NextResponse('Not found', { status: 404 });
  const body = await getObject(a.storage_key);
  return new NextResponse(body, { headers: { 'content-type': a.mime, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
