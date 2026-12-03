import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Analytics' };
const bar = (n: number, max: number) => (
  <div className="h-2 overflow-hidden rounded-full bg-[var(--soft)]"><div className="h-full rounded-full bg-brand" style={{ width: `${max ? Math.round((n / max) * 100) : 0}%` }} /></div>
);
export default async function Page() {
  await requireRole('admin');
  const [days, top, regions, devices, refs, clicks] = await Promise.all([
    q<{ d: string; views: number; reads: number; uniques: number }>(
      `select (at at time zone 'Asia/Kolkata')::date::text as d, count(*) filter (where kind = 'view')::int as views,
         count(*) filter (where kind = 'read')::int as reads, count(distinct visitor)::int as uniques
       from analytics_events where at > now() - interval '14 days' group by 1 order by 1`),
    q<{ title: string; views: number }>(
      `select coalesce(t.title, '(untitled)') as title, count(*) filter (where e.kind = 'view')::int as views
       from analytics_events e left join lateral (select title from article_translations x where x.article_id = e.article_id order by (x.lang = 'en') desc limit 1) t on true
       where e.at > now() - interval '7 days' and e.article_id is not null group by 1 order by views desc limit 10`),
    q<{ k: string; n: number }>("select coalesce(region, 'Unknown') as k, count(*)::int as n from analytics_events where kind = 'view' and at > now() - interval '7 days' group by 1 order by n desc limit 10"),
    q<{ k: string; n: number }>("select coalesce(device, 'Unknown') as k, count(*)::int as n from analytics_events where kind = 'view' and at > now() - interval '7 days' group by 1 order by n desc"),
    q<{ k: string; n: number }>("select coalesce(ref, 'Direct') as k, count(*)::int as n from analytics_events where kind = 'view' and at > now() - interval '7 days' group by 1 order by n desc limit 10"),
    q<{ n: number }>("select count(*)::int as n from short_link_clicks where at > now() - interval '7 days'"),
  ]);
  const max = (xs: { n?: number; views?: number }[]) => Math.max(1, ...xs.map((x) => x.n ?? x.views ?? 0));
  const totalViews = days.reduce((a, d) => a + d.views, 0);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Analytics</h1>
      <p className="text-sm text-[var(--muted)]">Readers who declined analytics are counted anonymously: they add to views but not to unique readers, and no IP is stored for them. Location comes from the hosting provider's headers and can be approximate.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass rounded-2xl p-4"><p className="text-sm text-[var(--muted)]">Views, 14 days</p><b className="text-2xl">{totalViews.toLocaleString('en-IN')}</b></div>
        <div className="glass rounded-2xl p-4"><p className="text-sm text-[var(--muted)]">Short-link clicks, 7 days</p><b className="text-2xl">{(clicks[0]?.n ?? 0).toLocaleString('en-IN')}</b></div>
        <div className="glass rounded-2xl p-4"><p className="text-sm text-[var(--muted)]">Unique readers today (consenting)</p><b className="text-2xl">{(days.at(-1)?.uniques ?? 0).toLocaleString('en-IN')}</b></div>
      </div>
      <section className="glass rounded-3xl p-5"><h2 className="gh">Daily views (IST)</h2>
        <table className="w-full text-sm"><thead><tr className="text-left text-[var(--muted)]"><th>Day</th><th>Views</th><th>Reads</th><th>Unique</th></tr></thead>
          <tbody>{days.map((d) => <tr key={d.d}><td className="py-1">{d.d}</td><td>{d.views}</td><td>{d.reads}</td><td>{d.uniques}</td></tr>)}</tbody></table>
      </section>
      <section className="glass rounded-3xl p-5"><h2 className="gh">Top stories, 7 days</h2>
        {top.map((t) => <div key={t.title} className="mb-2"><div className="flex justify-between text-sm"><span>{t.title}</span><b>{t.views}</b></div>{bar(t.views, max(top))}</div>)}
      </section>
      <div className="grid gap-3 md:grid-cols-2">
        {[['Areas (states and regions)', regions], ['Devices', devices], ['Where readers come from', refs]].map(([title, rows]) => (
          <section key={title as string} className="glass rounded-3xl p-5"><h2 className="gh">{title as string}</h2>
            {(rows as { k: string; n: number }[]).map((r) => <div key={r.k} className="mb-2"><div className="flex justify-between text-sm"><span>{r.k}</span><b>{r.n}</b></div>{bar(r.n, max(rows as { n: number }[]))}</div>)}
          </section>
        ))}
      </div>
    </div>
  );
}
