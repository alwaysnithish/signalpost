import { notifyFreshPosts } from '@/lib/notify';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';
import { getUser } from '@/lib/auth';
import { checkTransition } from '@/lib/workflow';
import { audit } from '@/lib/audit';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const u = await getUser();
  if (!u) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(params.id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const a = (await q<{ author_id: string; status: string }>('select author_id, status from articles where id = $1', [params.id]))[0];
  if (!a) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  const c = checkTransition(String(b.action), u, a);
  if (!c.ok) return NextResponse.json({ error: c.error }, { status: c.status });

  let at: string | null = null;
  if (b.action === 'schedule') {
    const d = new Date(b.at);
    if (isNaN(+d) || d <= new Date()) return NextResponse.json({ error: 'Choose a future time.' }, { status: 400 });
    at = d.toISOString();
  }
 try {
    if (b.action === 'reinstate') await q('select reinstate_article($1, $2)', [params.id, u.id]);
    else if (b.action === 'reopen') await q('select reopen_article($1, $2)', [params.id, u.id]);
    else await q('select transition_article($1, $2, $3, $4, $5)', [params.id, b.action, c.rule.to, u.id, at]);
  } catch {
    return NextResponse.json({ error: 'The change was refused by the database rules.' }, { status: 403 });
  }
  await audit(u.id, `article.${b.action}`, params.id);
  if (['publish', 'approve_publish', 'reinstate'].includes(String(b.action)) || c.rule.to === 'published') await notifyFreshPosts();
  revalidatePath('/'); revalidatePath('/te'); invalidateFeeds();
  return NextResponse.json({ ok: true, status: c.rule.to });
}
 
