import Link from 'next/link';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { createCommunity } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Communities' };
const inp = 'rounded-md border border-[var(--line)] px-3 py-2';
export default async function Page() {
  const u = await getUser();
  const rows = await q<{ slug: string; name: string; kind: string; members: number; joined: boolean }>(
    `select c.slug, c.name, c.kind, (select count(*)::int from community_members m where m.community_id = c.id) as members,
       exists (select 1 from community_members m where m.community_id = c.id and m.user_id = $1::uuid) as joined
     from communities c order by c.name`, [u?.id ?? null]);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Communities</h1>
      <p className="text-sm text-[var(--muted)]">Join a local or topic community to see its posts. Posts are reviewed the same way as comments.</p>
      {rows.length === 0 && <p className="glass rounded-md p-4">No communities yet.</p>}
      <ul className="space-y-3">
        {rows.map((c) => (
          <li key={c.slug}><Link href={`/communities/${c.slug}`} className="fc flex items-center justify-between gap-3">
            <span><b className="headline text-lg">{c.name}</b><span className="block text-sm text-[var(--muted)]">{c.kind === 'locality' ? 'Local' : 'Topic'} · {c.members} members</span></span>
            {c.joined && <span className="chip">Joined</span>}
          </Link></li>
        ))}
      </ul>
      {u?.roles.includes('admin') && (
        <form action={createCommunity} className="glass space-y-2 rounded-lg p-4">
          <h2 className="gh">Create a community</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="name" required maxLength={80} placeholder="Name" aria-label="Name" className={inp} />
            <input name="slug" required pattern="[a-z0-9-]{3,40}" placeholder="url-name" aria-label="Address name" className={inp} />
            <select name="kind" className={inp} aria-label="Kind"><option value="topic">Topic</option><option value="locality">Locality</option></select>
            <input name="description" maxLength={300} placeholder="Short description" aria-label="Description" className={inp} />
          </div>
          <button className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]">Create</button>
        </form>
      )}
    </div>
  );
}
