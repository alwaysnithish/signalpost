import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { timeAgo } from '@/lib/time';
import { toggleMembership, postToCommunity } from '../actions';

export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: { slug: string } }) {
  const u = await getUser();
  const c = (await q<{ id: string; slug: string; name: string; kind: string; description: string | null }>(
    'select id, slug, name, kind, description from communities where slug = $1', [params.slug]))[0];
  if (!c) notFound();
  const joined = u ? (await q('select 1 from community_members where community_id = $1::uuid and user_id = $2::uuid', [c.id, u.id])).length > 0 : false;
  const posts = await q<{ id: string; body: string; created_at: string; author: string; status: string }>(
    `select p.id, p.body, p.created_at, coalesce(usr.display_name, split_part(usr.email, '@', 1)) as author, p.status
     from community_posts p join users usr on usr.id = p.user_id
     where p.community_id = $1::uuid and (p.status = 'visible' or (p.status = 'held' and p.user_id = $2::uuid))
     order by p.created_at desc limit 100`, [c.id, u?.id ?? null]);
  const b = 'rounded-full px-5 py-2 font-semibold';
  return (
    <div className="space-y-3">
      <div className="glass rounded-lg p-5">
        <p className="tp">{c.kind === 'locality' ? 'Local community' : 'Topic community'}</p>
        <h1 className="my-1 text-2xl font-extrabold">{c.name}</h1>
        {c.description && <p className="text-[var(--text2)]">{c.description}</p>}
        <form action={toggleMembership} className="mt-3">
          <input type="hidden" name="id" value={c.id} /><input type="hidden" name="slug" value={c.slug} />
          <input type="hidden" name="joined" value={joined ? '1' : '0'} />
          {u ? <button className={joined ? `${b} border border-[var(--line)]` : `${b} bg-brand text-[var(--bg)]`}>{joined ? 'Leave' : 'Join'}</button>
             : <Link href="/login" className={`${b} inline-block bg-brand text-[var(--bg)]`}>Sign in to join</Link>}
        </form>
      </div>
      {joined && (
        <form action={postToCommunity} className="glass space-y-2 rounded-lg p-4">
          <input type="hidden" name="id" value={c.id} /><input type="hidden" name="slug" value={c.slug} />
          <label className="text-sm font-semibold" htmlFor="cp">Share with the community</label>
          <textarea id="cp" name="body" required maxLength={1000} className="min-h-[70px] w-full rounded-md border border-[var(--line)] px-4 py-2" />
          <button className={`${b} bg-brand text-[var(--bg)]`}>Post</button>
        </form>
      )}
      <ul className="space-y-2">
        {posts.length === 0 && <li className="glass rounded-md p-4">No posts yet.</li>}
        {posts.map((p) => (
          <li key={p.id} className="glass rounded-md p-4">
            <p className="text-sm"><b>{p.author}</b> <span className="text-[var(--muted)]">· {timeAgo(p.created_at, 'en')}</span>{p.status === 'held' && <span className="chip ml-2">Awaiting review</span>}</p>
            <p className="mt-1 whitespace-pre-wrap">{p.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
