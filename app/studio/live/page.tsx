import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { can } from '@/lib/policy';
import { createEvent, addUpdate, setScore, setStatus } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live desk' };
const inp = 'rounded-md border border-[var(--line)] px-4 py-2';
export default async function Page() {
  const u = await requireRole('writer', 'publisher', 'admin');
  const manage = can(u.roles, 'live.manage');
  const evs = await q<{ id: string; slug: string; title: string; status: string; score: { a?: { name: string; score: string; overs?: string }; b?: { name: string; score: string; overs?: string }; note?: string; batting?: string } | null }>('select id, slug, title, status, score from live_events order by created_at desc limit 20');
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Live desk</h1>
      {manage && (
        <form action={createEvent} className="glass flex flex-wrap gap-2 rounded-lg p-4">
          <input name="title" required maxLength={120} placeholder="e.g. IND vs AUS, 3rd T20" aria-label="Event title" className={`${inp} min-w-0 flex-1`} />
          <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Go live</button>
        </form>
      )}
      {evs.map((e) => (
        <section key={e.id} className="fc space-y-3">
          <div className="flex items-center justify-between gap-2"><Link href={`/live/${e.slug}`} className="headline font-bold">{e.title}</Link><span className="chip">{e.status}</span></div>
          {e.status === 'live' && (
            <form action={addUpdate} className="flex gap-2">
              <input type="hidden" name="id" value={e.id} />
              <input name="body" required maxLength={500} placeholder="Ball, wicket or update" aria-label="Update" className={`${inp} min-w-0 flex-1`} />
              <button className="rounded-md border border-[var(--line)] px-4 py-2 font-semibold hover:bg-[var(--soft)]">Post</button>
            </form>
          )}
          {manage && e.status === 'live' && (
            <form action={setScore} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <input type="hidden" name="id" value={e.id} />
              <input name="a_name" defaultValue={e.score?.a?.name} placeholder="Team A" aria-label="Team A" className={`${inp} sm:col-span-2`} />
              <input name="a_score" defaultValue={e.score?.a?.score} placeholder="182/4" aria-label="Team A score" className={inp} />
              <input name="a_overs" defaultValue={e.score?.a?.overs} placeholder="19.2" aria-label="Team A overs" className={inp} />
              <label className="flex items-center gap-1.5 text-sm"><input type="radio" name="batting" value="a" defaultChecked={e.score?.batting === 'a'} />batting</label>
              <input name="b_name" defaultValue={e.score?.b?.name} placeholder="Team B" aria-label="Team B" className={`${inp} sm:col-span-2`} />
              <input name="b_score" defaultValue={e.score?.b?.score} placeholder="188" aria-label="Team B score" className={inp} />
              <input name="b_overs" defaultValue={e.score?.b?.overs} placeholder="20" aria-label="Team B overs" className={inp} />
              <label className="flex items-center gap-1.5 text-sm"><input type="radio" name="batting" value="b" defaultChecked={e.score?.batting === 'b'} />batting</label>
              <input name="note" defaultValue={e.score?.note} maxLength={120} placeholder="Need 34 off 24 balls" aria-label="Match status line" className={`${inp} col-span-2 sm:col-span-5`} />
              <button className="rounded-md border border-[var(--line)] px-4 py-2 font-semibold hover:bg-[var(--soft)]">Update</button>
            </form>
          )}
          {manage && e.status === 'live' && (
            <form action={setStatus}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="ended" />
              <button className="text-sm text-brand underline">End event</button></form>
          )}
        </section>
      ))}
    </div>
  );
}
