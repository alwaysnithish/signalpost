import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { timeAgo } from '@/lib/time';
import { dismiss, clearAll, openAlert, savePrefs } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };
const KINDS: [string, string][] = [['post', 'New posts'], ['live', 'Live events starting'], ['reply', 'Replies to my comments'], ['digest', 'Daily digest ready'], ['system', 'Account and safety notices']];

export default async function Page() {
  const u = await getUser();
  if (!u) redirect('/login');
  // Alerts you have seen are erased a few minutes later (so pressing X on one never wipes the others you are still reading); the last 10 are kept.
  // Opening an alert, or pressing X, erases it at once.
  await q("delete from notifications where user_id = $1::uuid and read_at is not null and read_at < now() - interval '10 minutes'", [u.id]);
  const [items, prefs] = await Promise.all([
    q<{ id: string; body: string; link: string | null; created_at: string }>('select id::text, body, link, created_at from notifications where user_id = $1::uuid order by created_at desc, id desc limit 10', [u.id]),
    q<{ kinds: string[]; daily_limit: number }>('select kinds, daily_limit from notification_preferences where user_id = $1::uuid', [u.id]),
  ]);
  await q('update notifications set read_at = now() where user_id = $1::uuid and read_at is null', [u.id]); // seen now: the bell badge clears, and they are erased on a visit more than 10 minutes from now
  const p = prefs[0] ?? { kinds: KINDS.map(([k]) => k), daily_limit: 10 };
  return (
    <div className="space-y-3">
      <div className="glass rounded-lg p-5">
        <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">Notifications</h1>
          {items.length > 0 && <form action={clearAll}><button className="rounded-md border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--soft)]">Clear all</button></form>}
        </div>
        <p className="mt-1 text-sm text-[var(--muted)]">Alerts are erased after you have read them. The last 10 are kept.</p>
      </div>
      <ul className="space-y-2">
        {items.length === 0 && <li className="glass rounded-md p-4">You are all caught up.</li>}
        {items.map((n) => (
          <li key={n.id} className="glass flex items-start gap-3 rounded-md p-4">
            <div className="min-w-0 flex-1">
              <form action={openAlert} className="inline"><input type="hidden" name="id" value={n.id} /><button className="text-left font-semibold hover:underline">{n.body}</button></form>
              <span className="ml-2 text-sm text-[var(--muted)]">{timeAgo(n.created_at, 'en')}</span>
              <span className="chip ml-2">New</span>
            </div>
            <form action={dismiss}><input type="hidden" name="id" value={n.id} /><button aria-label="Dismiss" title="Dismiss" className="grid h-8 w-8 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--soft)]">✕</button></form>
          </li>
        ))}
      </ul>
      <form action={savePrefs} className="glass space-y-3 rounded-lg p-5">
        <h2 className="gh">Preferences</h2>
        {KINDS.map(([k, label]) => (
          <label key={k} className="flex items-center gap-3"><input type="checkbox" name="kind" value={k} defaultChecked={p.kinds.includes(k)} className="h-4 w-4" />{label}</label>
        ))}
        <label className="block text-sm font-semibold">Most notifications per day<input name="limit" type="number" min={0} max={100} defaultValue={p.daily_limit} className="mt-1 w-32 rounded-md border border-[var(--line)] px-3 py-1.5" /></label>
        <p className="text-sm text-[var(--muted)]">Alerts appear here and on the bell badge. They are not sent by email.</p>
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save preferences</button>
      </form>
    </div>
  );
}
