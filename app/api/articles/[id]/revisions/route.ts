import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { canSeeAll } from '@/lib/studio';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const owner = await q<{ author_id: string }>('select author_id from articles where id = $1::uuid', [params.id]);
  if (!owner[0] || (owner[0].author_id !== u.id && !canSeeAll(u))) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  const rows = await q<{ id: string; created_at: string; title: string | null }>(
    `select id::text, created_at, snapshot->'translations'->0->>'title' as title from article_revisions
     where article_id = $1::uuid order by id desc limit 30`, [params.id]);
  return NextResponse.json({ revisions: rows.map((r) => ({ ...r, id: Number(r.id) })) });
}
