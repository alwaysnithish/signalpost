import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { buildNow, deleteDigest } from './actions';

export const metadata = { title: 'Digest' };
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  await requireRole('publisher', 'admin');
  const list = await q<{ id: string; digest_date: string; n: number }>('select d.id, d.digest_date::text, (select count(*)::int from digest_items i where i.digest_id = d.id) as n from digests d order by d.digest_date desc limit 14');
  const b = 'rounded-full border border-[var(--line)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--soft)]';
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Daily digest</h1>
      {searchParams.msg && <p role="status" className="glass rounded-md p-3">{searchParams.msg}</p>}
      <p className="text-[var(--muted)]">The digest builds itself after the configured time when the scheduler runs (see Settings). Use this to build it early or rebuild it.</p>
      <form action={buildNow}><button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Build today’s digest now</button></form>
      <ul className="space-y-2">{list.map((d) => (
        <li key={d.id} className="fc flex items-center justify-between"><span>{d.digest_date} <span className="text-sm text-[var(--muted)]">· {d.n} stories</span></span>
          <form action={deleteDigest}><input type="hidden" name="id" value={d.id} /><button className={b}>Delete</button></form></li>))}
      </ul>
    </div>
  );
}
