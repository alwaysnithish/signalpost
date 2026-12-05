import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import ModActions from '@/components/ModActions';

export const metadata = { title: 'Moderation' };
export default async function Page() {
  await requireRole('admin');
  const rows = await q<{ id: string; body: string; status: string; email: string; story: string | null; reports: number; created_at: string }>(
    `select c.id, c.body, c.status, c.created_at, u.email,
       (select title from article_translations t where t.article_id = c.article_id order by (t.lang = 'en') desc limit 1) as story,
       (select count(*)::int from reports r where r.comment_id = c.id) as reports
     from comments c join users u on u.id = c.user_id
     where c.status <> 'removed' and (c.status = 'held' or exists (select 1 from reports r where r.comment_id = c.id))
     order by c.created_at desc limit 100`);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">Moderation queue</h1>
      {rows.length === 0 && <p className="glass rounded-2xl p-4">Nothing needs review.</p>}
      <ul className="space-y-3">{rows.map((r) => (
        <li key={r.id} className="fc">
          <p className="text-sm"><span className="chip">{r.status}</span> <span className="text-[var(--muted)]">{r.reports} report(s) · {r.email} · on “{r.story ?? 'Untitled'}”</span></p>
          <p className="my-2 whitespace-pre-wrap">{r.body}</p>
          <ModActions id={r.id} />
        </li>))}
      </ul>
    </div>
  );
}
