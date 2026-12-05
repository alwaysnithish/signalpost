import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { createPoll, closePoll } from './actions';

export const metadata = { title: 'Manage polls' };
const inp = 'w-full rounded-2xl border border-[var(--line)] px-4 py-2';
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  await requireRole('admin');
  const polls = await q<{ id: string; question: string; votes: number }>(
    `select p.id, p.question, (select count(*)::int from poll_votes v where v.poll_id = p.id) as votes from polls p where p.active order by p.created_at desc limit 50`);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Polls</h1>
      {searchParams.msg && <p role="status" className="glass rounded-2xl p-3">{searchParams.msg}</p>}
      <form action={createPoll} className="glass space-y-3 rounded-3xl p-4">
        <label className="block text-sm font-semibold">Question<input name="question" required maxLength={200} className={inp} /></label>
        <label className="block text-sm font-semibold">Options (one per line, 2 to 6)<textarea name="options" required rows={4} className={inp} /></label>
        <label className="block text-sm font-semibold">Closes after<select name="days" className={inp}><option value="">Never</option><option value="1">1 day</option><option value="3">3 days</option><option value="7">7 days</option></select></label>
        <button className="rounded-full bg-brand px-5 py-2 font-semibold text-white">Create poll</button>
      </form>
      <ul className="space-y-2">{polls.map((p) => (
        <li key={p.id} className="fc flex items-center justify-between gap-3"><span>{p.question} <span className="text-sm text-[var(--muted)]">· {p.votes} votes</span></span>
          <form action={closePoll}><input type="hidden" name="id" value={p.id} /><button className="rounded-full border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--soft)]">Close</button></form></li>))}
      </ul>
    </div>
  );
}
