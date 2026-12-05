import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';

const KINDS = ['like', 'insightful', 'support', 'sad', 'angry'];
const UUID = /^[0-9a-f-]{36}$/;

async function state(article: string, userId?: string) {
  const rows = await q<{ kind: string; n: number }>('select kind, count(*)::int as n from reactions where article_id = $1 group by kind', [article]);
  const counts = Object.fromEntries(KINDS.map((k) => [k, rows.find((r) => r.kind === k)?.n ?? 0]));
  let mine: string | null = null, saved = false;
  if (userId) {
    mine = (await q<{ kind: string }>('select kind from reactions where user_id = $1 and article_id = $2', [userId, article]))[0]?.kind ?? null;
    saved = (await q('select 1 from saves where user_id = $1 and article_id = $2', [userId, article])).length > 0;
  }
  return { counts, mine, saved, signedIn: !!userId };
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('article_id') ?? '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid article.' }, { status: 400 });
  const u = await getUser();
  return NextResponse.json(await state(id, u?.id));
}

export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || !UUID.test(b.article_id) || !(KINDS.includes(b.kind) || b.kind === 'save')) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (!(await allow(`react:${u.id}`, 60, 60))) return NextResponse.json({ error: 'Slow down a little.' }, { status: 429 });
  const live = "exists (select 1 from articles where id = $2 and status in ('published','corrected'))";
  if (b.kind === 'save') {
    await q(`with d as (delete from saves where user_id = $1 and article_id = $2 returning 1)
             insert into saves(user_id, article_id) select $1, $2 where not exists (select 1 from d) and ${live}`, [u.id, b.article_id]);
  } else {
    // Same reaction again removes it; a different one replaces it.
    await q(`with d as (delete from reactions where user_id = $1 and article_id = $2 and kind = $3 returning 1)
             insert into reactions(user_id, article_id, kind) select $1, $2, $3 where not exists (select 1 from d) and ${live}
             on conflict (user_id, article_id) do update set kind = excluded.kind`, [u.id, b.article_id, b.kind]);
  }
  return NextResponse.json(await state(b.article_id, u.id));
}
