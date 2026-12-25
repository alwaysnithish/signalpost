import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';

const KINDS = ['like', 'insightful', 'support', 'sad', 'angry'];
const UUID = /^[0-9a-f-]{36}$/;
const VID = 'rs_vid';

// Anyone can react. A signed-in reader's reaction belongs to the account; a visitor's belongs to a random id in a cookie.
// Saving a post needs an account.
async function state(article: string, userId?: string, visitor?: string) {
  const rows = await q<{ kind: string; n: number }>(
    `select kind, sum(n)::int as n from (
       select kind, count(*) as n from reactions where article_id = $1 group by kind
       union all select kind, count(*) from guest_reactions where article_id = $1 group by kind) t group by kind`, [article]);
  const counts = Object.fromEntries(KINDS.map((k) => [k, rows.find((r) => r.kind === k)?.n ?? 0]));
  let mine: string | null = null, saved = false;
  if (userId) {
    mine = (await q<{ kind: string }>('select kind from reactions where user_id = $1 and article_id = $2', [userId, article]))[0]?.kind ?? null;
    saved = (await q('select 1 from saves where user_id = $1 and article_id = $2', [userId, article])).length > 0;
  } else if (visitor) {
    mine = (await q<{ kind: string }>('select kind from guest_reactions where visitor = $1 and article_id = $2', [visitor, article]))[0]?.kind ?? null;
  }
  return { counts, mine, saved, signedIn: !!userId };
}

const visitorId = () => { const v = cookies().get(VID)?.value; return v && /^[a-f0-9]{32,64}$/.test(v) ? v : undefined; };

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('article_id') ?? '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid article.' }, { status: 400 });
  const u = await getUser();
  return NextResponse.json(await state(id, u?.id, visitorId()), { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const u = await getUser();
  const b = await req.json().catch(() => null);
  if (!b || !UUID.test(b.article_id) || !(KINDS.includes(b.kind) || b.kind === 'save')) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (b.kind === 'save' && !u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '0.0.0.0';
  if (!(await allow(`react:${u?.id ?? ip}`, 60, 60))) return NextResponse.json({ error: 'Slow down a little.' }, { status: 429 });
  if (!u && !(await allow(`reactip:${ip}`, 200, 3600))) return NextResponse.json({ error: 'Too many reactions from this network. Try later.' }, { status: 429 });
  const live = "exists (select 1 from articles where id = $2 and status in ('published','corrected'))";
  let visitor = visitorId(), fresh = false;
  if (b.kind === 'save') {
    await q(`with d as (delete from saves where user_id = $1 and article_id = $2 returning 1)
             insert into saves(user_id, article_id) select $1, $2 where not exists (select 1 from d) and ${live}`, [u!.id, b.article_id]);
  } else if (u) {
    // Same reaction again removes it; a different one replaces it.
    await q(`with d as (delete from reactions where user_id = $1 and article_id = $2 and kind = $3 returning 1)
             insert into reactions(user_id, article_id, kind) select $1, $2, $3 where not exists (select 1 from d) and ${live}
             on conflict (user_id, article_id) do update set kind = excluded.kind`, [u.id, b.article_id, b.kind]);
  } else {
    if (!visitor) { visitor = randomBytes(24).toString('hex'); fresh = true; }
    await q(`with d as (delete from guest_reactions where visitor = $1 and article_id = $2 and kind = $3 returning 1)
             insert into guest_reactions(visitor, article_id, kind) select $1, $2, $3 where not exists (select 1 from d) and ${live}
             on conflict (visitor, article_id) do update set kind = excluded.kind`, [visitor, b.article_id, b.kind]);
  }
  const res = NextResponse.json(await state(b.article_id, u?.id, visitor), { headers: { 'cache-control': 'no-store' } });
  if (fresh && visitor) res.cookies.set(VID, visitor, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24 * 365, path: '/' });
  return res;
}
