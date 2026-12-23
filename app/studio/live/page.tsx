import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { can } from '@/lib/policy';
import LiveComposer from '@/components/LiveComposer';
import ConfirmButton from '@/components/ConfirmButton';
import TimeAgo from '@/components/TimeAgo';
import { createEvent, startEvent, setScore, setStatus, deleteEvent, pinUpdate, deleteUpdate } from './actions';
import { TOPICS } from '@/lib/liveTopics';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live desk' };
const inp = 'rounded-lg border border-[var(--ln)] bg-[var(--cd)] px-3 py-2';
const ghost = 'rounded-lg border border-[var(--ln)] px-3.5 py-2 text-sm font-semibold hover:bg-[var(--sf)]';
type Ev = { id: string; slug: string; title: string; sport: string; summary: string | null; status: string; started_at: string | null; score: { a?: { name: string; score: string; overs?: string }; b?: { name: string; score: string; overs?: string }; note?: string; batting?: string } | null; n: number };
type Up = { id: string; event_id: string; body: string; kind: string; pinned: boolean; created_at: string };

export default async function Page() {
  const u = await requireRole('writer', 'publisher', 'admin');
  const manage = can(u.roles, 'live.manage');
  const evs = await q<Ev>(`select e.id, e.slug, e.title, e.sport, e.summary, e.status, e.started_at, e.score, (select count(*)::int from live_updates x where x.event_id = e.id) as n
    from live_events e order by (e.status = 'live') desc, (e.status = 'scheduled') desc, e.created_at desc limit 30`).catch(() => []);
  const ups = evs.length ? await q<Up>(`select id::text, event_id, body, kind, pinned, created_at from (
      select u.*, row_number() over (partition by event_id order by id desc) rn from live_updates u where event_id = any($1::uuid[])) t where rn <= 5 order by id desc`, [evs.map((e) => e.id)]).catch(() => []) : [];
  return (
    <div className="space-y-4">
      <h1 className="page-title">Live desk</h1>
      {manage && (
        <form action={createEvent} className="fc space-y-2">
          <h2 className="font-bold">Start a live event</h2>
          <input name="title" required maxLength={120} placeholder="Title, e.g. Hyderabad rain: live updates" aria-label="Event title" className={`${inp} w-full`} />
          <input name="summary" maxLength={300} placeholder="One line about what is happening (optional)" aria-label="Summary" className={`${inp} w-full`} />
          <div className="flex flex-wrap gap-2">
            <select name="topic" aria-label="Topic" className={`${inp} capitalize`}>{TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}</select>
            <select name="when" aria-label="When" className={inp}><option value="now">Go live now</option><option value="later">Save for later</option></select>
            <button className="ml-auto rounded-lg bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Create</button>
          </div>
        </form>
      )}
      {evs.length === 0 && <p className="fc">No live events yet.</p>}
      {evs.map((e) => (
        <section key={e.id} className="fc space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip inline-flex items-center gap-1.5 ${e.status === 'live' ? '!text-[var(--bl)]' : ''}`}>{e.status === 'live' && <span className="pulse" aria-hidden="true" />}{e.status === 'live' ? 'Live' : e.status === 'scheduled' ? 'Scheduled' : 'Ended'}</span>
            <span className="chip capitalize">{e.sport}</span>
            <Link href={`/live/${e.slug}`} className="min-w-0 flex-1 truncate font-bold">{e.title}</Link>
            <span className="text-sm text-[var(--mu)]">{e.n} update{e.n === 1 ? '' : 's'}</span>
          </div>
          {e.status === 'scheduled' && manage && <form action={startEvent}><input type="hidden" name="id" value={e.id} /><button className="rounded-lg bg-brand px-4 py-2 font-semibold text-[var(--bg)]">Go live now</button></form>}
          {e.status === 'live' && <LiveComposer eventId={e.id} />}
          {ups.filter((x) => x.event_id === e.id).length > 0 && (
            <ul className="divide-y divide-[var(--ln)] rounded-lg border border-[var(--ln)]">
              {ups.filter((x) => x.event_id === e.id).map((x) => (
                <li key={x.id} className="flex items-start gap-2 p-2.5 text-sm">
                  <span className="min-w-0 flex-1">{x.pinned && <b className="mr-1 text-[var(--bl)]">Pinned ·</b>}{x.kind !== 'update' && <b className="mr-1 uppercase text-[var(--bl)]">{x.kind === 'key' ? 'Key moment' : 'Breaking'} ·</b>}{x.body}<span className="ml-2 text-[var(--mu)]"><TimeAgo iso={x.created_at} /></span></span>
                  {manage && <form action={pinUpdate}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="update_id" value={x.id} /><button className="text-[var(--bl)] underline">{x.pinned ? 'Unpin' : 'Pin'}</button></form>}
                  {manage && <form action={deleteUpdate}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="update_id" value={x.id} /><ConfirmButton message="Delete this update?" className="text-[var(--er)] underline">Delete</ConfirmButton></form>}
                </li>
              ))}
            </ul>
          )}
          {manage && e.status === 'live' && (
            <details className="rounded-lg border border-[var(--ln)] p-3">
              <summary className="cursor-pointer text-sm font-semibold">Scoreboard (optional, for sport)</summary>
              <form action={setScore} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
                <input type="hidden" name="id" value={e.id} />
                <input name="a_name" defaultValue={e.score?.a?.name} placeholder="Team A" aria-label="Team A" className={`${inp} sm:col-span-2`} />
                <input name="a_score" defaultValue={e.score?.a?.score} placeholder="182/4" aria-label="Team A score" className={inp} />
                <input name="a_overs" defaultValue={e.score?.a?.overs} placeholder="19.2" aria-label="Team A overs" className={inp} />
                <label className="flex items-center gap-1.5 text-sm"><input type="radio" name="batting" value="a" defaultChecked={e.score?.batting === 'a'} />batting</label>
                <input name="b_name" defaultValue={e.score?.b?.name} placeholder="Team B" aria-label="Team B" className={`${inp} sm:col-span-2`} />
                <input name="b_score" defaultValue={e.score?.b?.score} placeholder="188" aria-label="Team B score" className={inp} />
                <input name="b_overs" defaultValue={e.score?.b?.overs} placeholder="20" aria-label="Team B overs" className={inp} />
                <label className="flex items-center gap-1.5 text-sm"><input type="radio" name="batting" value="b" defaultChecked={e.score?.batting === 'b'} />batting</label>
                <input name="note" defaultValue={e.score?.note} maxLength={120} placeholder="Need 34 off 24 balls" aria-label="Status line" className={`${inp} col-span-2 sm:col-span-5`} />
                <button className={ghost}>Update</button>
              </form>
            </details>
          )}
          {manage && (
            <div className="flex flex-wrap gap-2 border-t border-[var(--ln)] pt-3">
              {e.status === 'live' && <form action={setStatus}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="ended" /><ConfirmButton message="End this event? Readers will see it as finished." className={ghost}>End event</ConfirmButton></form>}
              {e.status === 'ended' && <form action={setStatus}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="live" /><button className={ghost}>Reopen</button></form>}
              {e.status === 'ended' && <form action={deleteEvent} className="ml-auto"><input type="hidden" name="id" value={e.id} /><ConfirmButton message="Delete this event and all its updates for good? This cannot be undone." className="rounded-lg border border-[var(--er)] px-3.5 py-2 text-sm font-semibold text-[var(--er)] hover:bg-[var(--sf)]">Delete event</ConfirmButton></form>}
              {e.status !== 'ended' && <span className="ml-auto self-center text-xs text-[var(--mu)]">An event can be deleted once it has ended.</span>}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
