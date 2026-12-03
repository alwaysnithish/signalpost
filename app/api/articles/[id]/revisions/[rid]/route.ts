import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { canSeeAll } from '@/lib/studio';

export async function GET(_req: Request, { params }: { params: { id: string; rid: string } }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(params.id) || !/^\d{1,12}$/.test(params.rid)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const owner = await q<{ author_id: string }>('select author_id from articles where id = $1::uuid', [params.id]);
  if (!owner[0] || (owner[0].author_id !== u.id && !canSeeAll(u))) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  const r = await q<{ snapshot: unknown }>('select snapshot from article_revisions where id = $1::bigint and article_id = $2::uuid', [params.rid, params.id]);
  if (!r[0]) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return NextResponse.json({ snapshot: r[0].snapshot });
}
