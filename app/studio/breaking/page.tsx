import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import TimeAgo from '@/components/TimeAgo';
import { postBreaking, endBreaking } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Breaking alerts' };
const inp = 'rounded-md border border-[var(--line)] px-3 py-2';
export default async function Page() {
  await requireRole('publisher', 'admin');
  const rows = await q<{ id: string; text: string; href: string | null; created_at: string; live: boolean }>(
    'select id, text, href, created_at, expires_at > now() as live from breaking_news order by created_at desc limit 15').catch(() => []);
  return (
    <div className="space-y-4">
      <h1 className="text-[2rem]">Breaking alerts</h1>
      <p className="text-sm text-[var(--mu)]">An alert shows as a red bar across the top of every page until it expires or you end it. Keep it to one short line.</p>
      <form action={postBreaking} className="glass grid gap-2 rounded-lg p-4 sm:grid-cols-[1fr_auto]">
        <input name="text" required maxLength={160} placeholder="e.g. Heavy rain alert for Hyderabad till 8 pm" aria-label="Alert text" className={`${inp} sm:col-span-2`} />
        <input name="href" placeholder="Optional link, e.g. /live/ind-vs-aus-3f2a" aria-label="Link (optional)" className={inp} />
        <div className="flex gap-2">
          <select name="hours" aria-label="Show for" className={inp} defaultValue="3"><option value="1">1 hour</option><option value="3">3 hours</option><option value="12">12 hours</option><option value="24">24 hours</option></select>
          <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Publish</button>
        </div>
      </form>
      <ul className="space-y-2">
        {rows.length === 0 && <li className="text-[var(--mu)]">No alerts yet.</li>}
        {rows.map((r) => (
          <li key={r.id} className="fc flex items-center justify-between gap-3 !p-3.5">
            <div className="min-w-0"><p className="font-semibold">{r.text}</p><p className="text-xs text-[var(--mu)]">{r.live ? 'Showing now' : 'Ended'} · <TimeAgo iso={r.created_at} />{r.href ? ` · ${r.href}` : ''}</p></div>
            {r.live && <form action={endBreaking}><input type="hidden" name="id" value={r.id} /><button className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--soft)]">End now</button></form>}
          </li>
        ))}
      </ul>
    </div>
  );
}
