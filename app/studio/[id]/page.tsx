import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { sanitize } from '@/lib/sanitize';
import { actionsFor, canSeeAll } from '@/lib/studio';
import { articlePath, formatPublicId, type Lang } from '@/lib/config';
import StudioActions from '@/components/StudioActions';
import { addCorrection } from './actions';

export const metadata = { title: 'Review story' };
export default async function Detail({ params }: { params: { id: string } }) {
  const u = await requireRole('writer', 'editor', 'publisher', 'admin');
  if (!/^[0-9a-f-]{36}$/.test(params.id)) notFound();
  const a = (await q<{ id: string; public_id: number; status: string; format: string; author_id: string; global_count: number | null; category_count: number | null; category: string }>(
    `select a.id, a.public_id, a.status, a.format, a.author_id, a.global_count, a.category_count, c.slug as category
     from articles a join categories c on c.id = a.category_id where a.id = $1`, [params.id]))[0];
  if (!a) notFound();
  if (a.author_id !== u.id && !canSeeAll(u)) redirect('/studio');
  const [tr, ev] = await Promise.all([
    q<{ lang: Lang; slug: string; title: string; summary: string | null; body_html: string; status: string }>('select lang, slug, title, summary, body_html, status from article_translations where article_id = $1 order by lang', [a.id]),
    q<{ action: string; email: string | null; created_at: string }>('select e.action, u.email, e.created_at from publication_events e left join users u on u.id = e.actor_id where e.article_id = $1 order by e.created_at desc', [a.id]),
  ]);
  return (
    <div className="space-y-3">
      <Link href="/studio" className="text-sm text-brand underline">All stories</Link>
      <div className="glass rounded-lg p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm"><span className="chip">{a.status}</span><span className="tp">{a.format}</span><span className="text-[var(--muted)]">{formatPublicId(a.public_id)}{a.global_count ? ` · /${a.global_count} · /${a.category}/${a.category_count}` : ''}</span></div>
        {['draft', 'review'].includes(a.status) && <Link href={`/studio/${a.id}/edit`} className="mb-3 inline-block rounded-md border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--sf)]">Edit story</Link>}
        <div className="mt-3"><StudioActions id={a.id} actions={actionsFor(u, a)} /></div>
      </div>
      {tr.map((t) => (
        <section key={t.lang} lang={t.lang} className="glass rounded-lg p-5">
          <p className="tp">{t.lang === 'te' ? 'తెలుగు' : 'English'} · {t.status} · /{t.slug}</p>
          <h1 className="my-2 text-2xl font-extrabold">{t.title}</h1>
          {t.summary && <p className="mb-3 text-[var(--text2)]">{t.summary}</p>}
          <div className="article" dangerouslySetInnerHTML={{ __html: sanitize(t.body_html) }} />
          {a.status === 'published' && <Link className="text-brand underline" href={articlePath(t.lang, t.slug)}>Open public page</Link>}
        </section>
      ))}
      {['published', 'corrected'].includes(a.status) && (
        <form action={addCorrection} className="glass space-y-2 rounded-lg p-4">
          <h2 className="gh">Correction or update</h2>
          <input type="hidden" name="id" value={a.id} />
          <select name="kind" aria-label="Kind" className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm"><option value="correction">Correction (marks the story as corrected)</option><option value="update">Update note (story stays as it is)</option></select>
          <textarea name="note" required minLength={5} maxLength={1000} placeholder="What changed and why" aria-label="Note" className="w-full rounded-md border border-[var(--line)] px-4 py-2" />
          <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Add to the record</button>
        </form>
      )}
      <section className="glass rounded-lg p-4"><h2 className="gh">History</h2>
        {ev.length === 0 && <p className="px-2 text-sm text-[var(--muted)]">No changes yet.</p>}
        {ev.map((e, i) => <p key={i} className="px-2 py-1 text-sm">{e.action} by {e.email ?? 'system'} <span className="text-[var(--muted)]">· {new Date(e.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span></p>)}
      </section>
    </div>
  );
}
