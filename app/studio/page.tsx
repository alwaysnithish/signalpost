import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireRole, type SessionUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { studioList, actionsFor, canSeeAll, type Row } from '@/lib/studio';
import { formatPublicId, articlePath, type Lang } from '@/lib/config';
import { timeAgo } from '@/lib/time';
import StudioActions from '@/components/StudioActions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Studio' };

const TABS: [string, string][] = [
  ['overview', 'Overview'], ['pipeline', 'Pipeline'], ['calendar', 'Calendar'], ['analytics', 'Analytics'], ['audience', 'Audience'],
  ['writer', 'Writer'], ['editor', 'Editor'], ['publisher', 'Publisher'], ['admin', 'Admin'], ['compose', 'Compose'],
];
const COLS = ['draft', 'review', 'approved', 'scheduled', 'published'];
const IST = (d: string) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';

// Admins hold every role, so they see every role's tab.
import type { Role } from '@/lib/policy';
const has = (u: SessionUser, r: Role) => u.roles.includes(r) || u.roles.includes('admin');
function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="glass rounded-lg p-5"><h2 className="gh !p-0 mb-3">{title}</h2>{children}</section>;
}
function Stat({ label, value }: { label: string; value: number | string }) {
  return <div className="glass rounded-md p-4"><p className="text-sm text-[var(--mu)]">{label}</p><b className="text-2xl">{value}</b></div>;
}
function StoryRow({ r, u }: { r: Row; u: SessionUser }) {
  const acts = actionsFor(u, r);
  return (
    <li className="fc">
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className="chip">{r.status}</span><span className="tp">{r.format}</span><span className="text-[var(--mu)]">{formatPublicId(r.public_id)} · {r.author} · {timeAgo(r.updated_at, 'en')}</span></div>
      <Link href={`/studio/${r.id}`} className="headline mt-1 block text-lg font-bold">{r.title ?? 'Untitled'}</Link>
      {acts.length > 0 && <div className="mt-2"><StudioActions id={r.id} actions={acts} /></div>}
    </li>
  );
}
function List({ rows, u, empty }: { rows: Row[]; u: SessionUser; empty: string }) {
  if (!rows.length) return <p className="text-[var(--mu)]">{empty}</p>;
  return <ul className="space-y-3">{rows.map((r) => <StoryRow key={r.id} r={r} u={u} />)}</ul>;
}

export default async function Studio({ searchParams }: { searchParams: { tab?: string } }) {
  const u = await requireRole('writer', 'editor', 'publisher', 'admin');
  const tab = TABS.some(([k]) => k === searchParams.tab) ? searchParams.tab! : 'overview';
  const all = (await studioList(u).catch(() => null)) ?? [];
  const staff = canSeeAll(u);
  const scope = [u.id, staff];

  const tabHref = (k: string) => `/studio?tab=${k}`;
  const visibleTabs = TABS.filter(([k]) => {
    if (k === 'audience' || k === 'admin') return u.roles.includes('admin');
    if (k === 'writer') return has(u, 'writer');
    if (k === 'editor') return has(u, 'editor');
    if (k === 'publisher') return has(u, 'publisher');
    return true;
  });

  let body: ReactNode = null;
  if (tab === 'overview') {
    const count = (s: string) => all.filter((r) => r.status === s).length;
    const views = (await q<{ n: number }>("select count(*)::int as n from analytics_events where kind = 'view' and at >= date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'").catch(() => [{ n: 0 }]))[0].n;
    const needsYou = all.filter((r) => actionsFor(u, r).length > 0).length;
    body = (
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={staff ? 'Stories (all)' : 'Your stories'} value={all.length} />
          <Stat label="Need your action" value={needsYou} />
          <Stat label="Views today (site)" value={views.toLocaleString('en-IN')} />
          <Stat label="Drafts" value={count('draft')} />
          <Stat label="In review" value={count('review')} />
          <Stat label="Scheduled" value={count('scheduled')} />
        </div>
        <Card title="Needs your action"><List rows={all.filter((r) => actionsFor(u, r).length > 0).slice(0, 10)} u={u} empty="Nothing waiting for you right now." /></Card>
      </div>
    );
  } else if (tab === 'pipeline') {
    body = (
      <div className="grid gap-3 overflow-x-auto md:grid-cols-5">
        {COLS.map((c) => {
          const rows = all.filter((r) => r.status === c);
          return (
            <div key={c} className="glass min-w-[200px] rounded-md p-3">
              <h2 className="gh !p-0 mb-2 flex justify-between"><span>{c}</span><span>{rows.length}</span></h2>
              <ul className="space-y-2">{rows.map((r) => (
                <li key={r.id} className="rounded-md border border-[var(--line)] bg-[var(--cd)] p-2 text-sm">
                  <Link href={`/studio/${r.id}`} className="font-semibold">{r.title ?? 'Untitled'}</Link>
                  <span className="block text-xs text-[var(--mu)]">{r.author}</span>
                </li>
              ))}</ul>
            </div>
          );
        })}
      </div>
    );
  } else if (tab === 'calendar') {
    const sched = await q<{ id: string; title: string | null; scheduled_at: string; public_id: number }>(
      `select a.id, a.public_id, a.scheduled_at, (select title from article_translations t where t.article_id = a.id order by (t.lang = 'en') desc limit 1) as title
       from articles a where a.status = 'scheduled' and (a.author_id = $1::uuid or $2::boolean) order by a.scheduled_at limit 60`, scope).catch(() => []);
    const digests = await q<{ digest_date: string; published_at: string }>('select digest_date::text, published_at from digests order by digest_date desc limit 7').catch(() => []);
    body = (
      <div className="space-y-3">
        <Card title="Scheduled to go live">
          {sched.length === 0 && <p className="text-[var(--mu)]">Nothing is scheduled. Schedule a story from its review page.</p>}
          <ul className="space-y-2">{sched.map((s) => <li key={s.id} className="flex justify-between gap-3 border-b border-[var(--line)] py-2 text-sm"><span>{s.title ?? 'Untitled'} <span className="text-[var(--mu)]">{formatPublicId(s.public_id)}</span></span><b>{IST(s.scheduled_at)}</b></li>)}</ul>
        </Card>
        <Card title="Recent daily digests">
          {digests.length === 0 && <p className="text-[var(--mu)]">No digest yet. It builds after the time set in Settings.</p>}
          <ul className="space-y-2 text-sm">{digests.map((d) => <li key={d.digest_date}>{d.digest_date} <span className="text-[var(--mu)]">built {IST(d.published_at)}</span></li>)}</ul>
        </Card>
        <p className="text-sm text-[var(--mu)]">Best reading times are shown in Analytics (reading hours for your site).</p>
      </div>
    );
  } else if (tab === 'analytics') {
    const top = await q<{ title: string; views: number; id: string }>(
      `select a.id, coalesce(t.title, '(untitled)') as title, count(e.id)::int as views
       from articles a left join lateral (select title from article_translations x where x.article_id = a.id order by (x.lang = 'en') desc limit 1) t on true
       left join analytics_events e on e.article_id = a.id and e.kind = 'view' and e.at > now() - interval '7 days'
       where a.status in ('published','corrected') and (a.author_id = $1::uuid or $2::boolean)
       group by a.id, t.title order by views desc limit 10`, scope).catch(() => []);
    const reads = await q<{ views: number; reads: number }>(
      `select count(*) filter (where kind = 'view')::int as views, count(*) filter (where kind = 'read')::int as reads
       from analytics_events e join articles a on a.id = e.article_id where e.at > now() - interval '7 days' and (a.author_id = $1::uuid or $2::boolean)`, scope).catch(() => [{ views: 0, reads: 0 }]);
    const r = reads[0];
    body = (
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Views, 7 days" value={r.views.toLocaleString('en-IN')} />
          <Stat label="Read to the end, 7 days" value={r.views ? `${Math.round((r.reads / r.views) * 100)}%` : '–'} />
          <Stat label="Published stories" value={all.filter((x) => x.status === 'published' || x.status === 'corrected').length} />
        </div>
        <Card title="Top stories, 7 days">
          {top.length === 0 && <p className="text-[var(--mu)]">No views yet.</p>}
          <ol className="space-y-2">{top.map((t) => <li key={t.id} className="flex justify-between gap-3 text-sm"><Link href={`/studio/${t.id}`} className="underline">{t.title}</Link><b>{t.views}</b></li>)}</ol>
        </Card>
      </div>
    );
  } else if (tab === 'audience') {
    const [regions, devices, refs] = await Promise.all([
      q<{ k: string; n: number }>("select coalesce(region, 'Unknown') as k, count(*)::int as n from analytics_events where kind = 'view' and at > now() - interval '7 days' group by 1 order by n desc limit 8").catch(() => []),
      q<{ k: string; n: number }>("select coalesce(device, 'Unknown') as k, count(*)::int as n from analytics_events where kind = 'view' and at > now() - interval '7 days' group by 1 order by n desc").catch(() => []),
      q<{ k: string; n: number }>("select coalesce(ref, 'Direct') as k, count(*)::int as n from analytics_events where kind = 'view' and at > now() - interval '7 days' group by 1 order by n desc limit 8").catch(() => []),
    ]);
    const bars = (rows: { k: string; n: number }[]) => {
      const max = Math.max(1, ...rows.map((x) => x.n));
      return rows.length === 0 ? <p className="text-[var(--mu)]">No data yet.</p> : rows.map((x) => (
        <div key={x.k} className="mb-2"><div className="flex justify-between text-sm"><span>{x.k}</span><b>{x.n}</b></div><div className="h-2 overflow-hidden rounded-full bg-[var(--sf)]"><div className="h-full rounded-full bg-[var(--bl)]" style={{ width: `${Math.round((x.n / max) * 100)}%` }} /></div></div>
      ));
    };
    body = (
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Areas">{bars(regions)}</Card>
        <Card title="Devices">{bars(devices)}</Card>
        <Card title="Where readers come from">{bars(refs)}</Card>
        <p className="text-sm text-[var(--mu)] md:col-span-3">Only admins see audience data. Locations are approximate and come from your hosting provider. Individual IP addresses are never shown.</p>
      </div>
    );
  } else if (tab === 'writer') {
    body = <Card title="Your stories"><List rows={all.filter((r) => r.author_id === u.id)} u={u} empty="No stories yet. Start one from Compose." /></Card>;
  } else if (tab === 'editor') {
    body = <Card title="Review queue"><List rows={all.filter((r) => r.status === 'review')} u={u} empty="Nothing waiting for review." /></Card>;
  } else if (tab === 'publisher') {
    body = <div className="space-y-3"><div className="flex gap-2 text-sm font-semibold"><Link href="/studio/live" className="rounded-md border border-[var(--line)] px-4 py-2 hover:bg-[var(--sf)]">Live desk</Link><Link href="/studio/breaking" className="rounded-md border border-[var(--line)] px-4 py-2 hover:bg-[var(--sf)]">Breaking alerts</Link></div><Card title="Ready to publish"><List rows={all.filter((r) => r.status === 'approved' || r.status === 'scheduled')} u={u} empty="Nothing approved or scheduled." /></Card></div>;
  } else if (tab === 'admin') {
    const log = await q<{ action: string; email: string | null; created_at: string }>(
      'select a.action, usr.email, a.created_at from audit_logs a left join users usr on usr.id = a.actor_id order by a.id desc limit 15').catch(() => []);
    const links: [string, string][] = [['/admin/categories', 'Categories'], ['/admin/social', 'Social links'], ['/admin/moderation', 'Moderation'], ['/admin/polls', 'Polls'], ['/admin/digest', 'Digest'], ['/admin/settings', 'Settings'], ['/admin/support', 'Support cases'], ['/admin/analytics', 'Analytics'], ['/admin/watermark', 'Watermark'], ['/admin/integrations', 'Integrations'], ['/live', 'Live']];
    body = (
      <div className="space-y-3">
        <Card title="Admin pages"><div className="flex flex-wrap gap-2">{links.map(([h, l]) => <Link key={h} href={h} className="rounded-md border border-[var(--line)] px-4 py-2 text-sm font-semibold hover:bg-[var(--sf)]">{l}</Link>)}</div></Card>
        <Card title="Recent activity">
          <ul className="space-y-2 text-sm">{log.map((l, i) => <li key={i} className="flex justify-between gap-3 border-b border-[var(--line)] py-1.5"><span>{l.action}</span><span className="text-[var(--mu)]">{l.email ?? 'system'} · {IST(l.created_at)}</span></li>)}</ul>
        </Card>
      </div>
    );
  } else if (tab === 'compose') {
    body = (
      <Card title="Compose">
        <p className="mb-3 text-[var(--t2)]">Write a new story: English, Telugu, photos, video, embeds, hashtags. It is saved as a draft and autosaves as you write.</p>
        <Link href="/studio/new" className="inline-block rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Start a new story</Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Studio</h1>
        {u.roles.some((r) => ['writer', 'admin'].includes(r)) && <Link href="/studio/new" className="rounded-md bg-brand px-4 py-2 font-semibold text-[var(--bg)]">New story</Link>}
      </div>
      <nav aria-label="Studio sections" className="tabs overflow-x-auto">
        {visibleTabs.map(([k, label]) => (
          <Link key={k} href={tabHref(k)} aria-current={tab === k ? 'true' : undefined} className="whitespace-nowrap">{label}</Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
