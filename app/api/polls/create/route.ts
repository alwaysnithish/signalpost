import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';

// A poll made from inside the editor. It lives in the post that carries it; there is no separate polls section.
export async function POST(req: NextRequest) {
  const u = await getUser();
  if (!u || !u.roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r))) return NextResponse.json({ error: 'Your role cannot add polls.' }, { status: 403 });
  if (!(await allow(`pollnew:${u.id}`, 30, 3600))) return NextResponse.json({ error: 'Too many polls. Try again later.' }, { status: 429 });
  const b = await req.json().catch(() => null);
  const question = String(b?.question ?? '').trim();
  const options: string[] = (Array.isArray(b?.options) ? b.options : []).map((x: unknown) => String(x).trim()).filter(Boolean);
  const days = Number(b?.days) || 0;
  if (question.length < 3 || question.length > 200) return NextResponse.json({ error: 'Write the question (3 to 200 characters).' }, { status: 400 });
  if (options.length < 2 || options.length > 6 || options.some((o) => o.length > 100) || new Set(options.map((o) => o.toLowerCase())).size !== options.length) return NextResponse.json({ error: 'Give 2 to 6 different options, up to 100 characters each.' }, { status: 400 });
  const id = (await q<{ id: string }>(
    `insert into polls(question, closes_at, created_by) values ($1, case when $2::int > 0 then now() + ($2::int || ' days')::interval end, $3::uuid) returning id`, [question, Math.min(days, 90), u.id]))[0].id;
  for (let i = 0; i < options.length; i++) await q('insert into poll_options(poll_id, label, position) values ($1::uuid, $2, $3)', [id, options[i], i]);
  return NextResponse.json({ id, question });
}
