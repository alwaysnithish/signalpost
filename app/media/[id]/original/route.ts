import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { publicUrlFor } from '@/lib/s3';

// The stored file, for staff. It lives in the bucket; this just points staff at it.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u || !u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return new NextResponse('Forbidden', { status: 403 });
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return new NextResponse('Not found', { status: 404 });
  const a = (await q<{ storage_key: string }>('select storage_key from media_assets where id = $1::uuid', [params.id]))[0];
  if (!a || !/^uploads\//.test(a.storage_key)) return new NextResponse('Not found', { status: 404 });
  return NextResponse.redirect(publicUrlFor(a.storage_key), { status: 302, headers: { 'cache-control': 'private, no-store' } });
}
