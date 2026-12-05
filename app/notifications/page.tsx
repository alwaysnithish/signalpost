import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { timeAgo } from '@/lib/time';
import { markAllRead, savePrefs } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };
const KINDS: [string, string][] = [['reply', 'Replies to my comments'], ['digest', 'Daily digest ready'], ['community', 'Community activity'], ['poll', 'Poll results'], ['system', 'Account and safety notices']];

export default async function Page() {
  const u = await getUser();
  if (!u) redirect('/login');
  const [items, prefs] = await Promise.all([
    q<{ id: string; body: string; link: string | null; read_at: string | null; created_at: string }>('select id, body, link, read_at, created_at from notifications where user_id = $1::uuid order by created_at desc limit 50', [u.id]),
    q<{ kinds: string[]; daily_limit: number }>('select kinds, daily_limit from notification_preferences where user_id = $1::uuid', [u.id]),
  ]);
  const p = prefs[0] ?? { kinds: KINDS.map(([k]) => k), daily_limit: 10 };
  const unread = items.filter((i) => !i.read_at).length;
  return (
    <div className="space-y-3">
      <div className="glass rounded-lg p-5">
        <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Notifications</h1>
          {unread > 0 && <form action={markAllRead}><button className="rounded-md border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--soft)]">Mark all read ({unread})</button></form>}
        </div>
      </div>
      <ul className="space-y-2">
        {items.length === 0 && <li className="glass rounded-md p-4">Nothing yet.</li>}
        {items.map((n) => (
          <li key={n.id} className={`glass rounded-md p-4 ${n.read_at ? '' : 'border-[var(--blue)]'}`}>
            {n.link ? <Link href={n.link} className="font-semibold">{n.body}</Link> : <span className="font-semibold">{n.body}</span>}
            <span className="ml-2 text-sm text-[var(--muted)]">{timeAgo(n.created_at, 'en')}</span>
            {!n.read_at && <span className="chip ml-2">New</span>}
          </li>
        ))}
      </ul>
      <form action={savePrefs} className="glass space-y-3 rounded-lg p-5">
        <h2 className="gh">Preferences</h2>
        {KINDS.map(([k, label]) => (
          <label key={k} className="flex items-center gap-3"><input type="checkbox" name="kind" value={k} defaultChecked={p.kinds.includes(k)} className="h-4 w-4" />{label}</label>
        ))}
        <label className="block text-sm font-semibold">Most notifications per day<input name="limit" type="number" min={0} max={100} defaultValue={p.daily_limit} className="mt-1 w-32 rounded-md border border-[var(--line)] px-3 py-1.5" /></label>
        <p className="text-sm text-[var(--muted)]">Notifications appear here only. There are no email or push alerts.</p>
        <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Save preferences</button>
      </form>
    </div>
  );
}
