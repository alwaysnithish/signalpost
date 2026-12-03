import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/policy';
import { originOf } from '@/lib/site';

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!can(u.roles, 'article.draft') && !can(u.roles, 'article.review') && !can(u.roles, 'settings'))
    return NextResponse.json({ error: 'Your role cannot create short links.' }, { status: 403 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.article_id !== 'string' || !/^[0-9a-f-]{36}$/.test(b.article_id)) return NextResponse.json({ error: 'Invalid article.' }, { status: 400 });
  const existing = await q<{ code: string }>('select code from short_links where article_id = $1 and active limit 1', [b.article_id]);
  const code = existing[0]?.code ?? randomBytes(5).toString('hex').slice(0, 6).replace(/[^a-z0-9]/g, 'a');
  if (!existing[0]) {
    try { await q('insert into short_links(code, article_id, created_by) values ($1,$2,$3)', [code, b.article_id, u.id]); }
    catch { return NextResponse.json({ error: 'Could not create the link.' }, { status: 400 }); }
  }
  return NextResponse.json({ code, url: `${originOf(req.headers)}/s/${code}` });
}
