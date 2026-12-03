import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { getEvidence, safeEvidenceKey } from '@/lib/storage';
import { audit } from '@/lib/audit';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u || !u.roles.includes('admin')) return new NextResponse('Forbidden', { status: 403 });
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return new NextResponse('Not found', { status: 404 });
  const e = (await q<{ storage_key: string; mime: string }>('select storage_key, mime from support_evidence where id = $1::uuid', [params.id]))[0];
  if (!e || !safeEvidenceKey(e.storage_key)) return new NextResponse('Not found', { status: 404 });
  await audit(u.id, 'evidence.view', params.id);
  const body = await getEvidence(e.storage_key);
  const ext = e.storage_key.split('.').pop();
  return new NextResponse(body, { headers: { 'content-type': e.mime, 'content-disposition': `attachment; filename="evidence.${ext}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
