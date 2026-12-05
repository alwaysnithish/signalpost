import Link from 'next/link';
import { q } from '@/lib/db';
import { parsePublicId, STATUS_TEXT } from '@/lib/verify';
import { articlePath, formatPublicId, type Lang } from '@/lib/config';

export const metadata = { title: 'Verify a story' };
type Rec = { public_id: number; status: string; published_at: string | null; title: string | null; slug: string | null; lang: Lang | null; events: { action: string; at: string }[] };
const FRIENDLY: Record<string, string> = { publish: 'Published', withdraw: 'Withdrawn', remove: 'Removed' };

export default async function Verify({ searchParams }: { searchParams: { id?: string } }) {
  const raw = (searchParams.id ?? '').trim();
  const num = raw ? parsePublicId(raw) : null;
  let rec: Rec | null = null, failed = false;
  if (num) {
    try {
      rec = (await q<Rec>(
        `select a.public_id, a.status, a.published_at,
           (select title from article_translations t where t.article_id = a.id order by (t.lang = 'en') desc limit 1) as title,
           (select slug from article_translations t where t.article_id = a.id and t.status in ('published','withdrawn') order by (t.lang = 'en') desc limit 1) as slug,
           (select lang from article_translations t where t.article_id = a.id and t.status in ('published','withdrawn') order by (t.lang = 'en') desc limit 1) as lang,
           (select coalesce(json_agg(json_build_object('action', e.action, 'at', e.created_at) order by e.created_at), '[]'::json)
              from publication_events e where e.article_id = a.id and e.action in ('publish','withdraw','remove')) as events
         from articles a where a.public_id = $1::bigint and a.status in ('published','corrected','withdrawn','removed')`, [num]))[0] ?? null;
    } catch { failed = true; }
  }
  const removed = rec?.status === 'removed';
  return (
    <div className="space-y-3">
      <div className="glass rounded-lg p-5">
        <h1 className="mb-1 text-2xl font-extrabold">Verify a story</h1>
        <p className="mb-3 text-[var(--muted)]">Enter a SignalPost ID (like SP-000123) to confirm a story was published here and see its status.</p>
        <form method="get" className="flex gap-2" role="search">
          <input name="id" defaultValue={raw} placeholder="SP-000123" aria-label="Story ID" className="min-w-0 flex-1 rounded-md border border-[var(--line)] px-4 py-2" />
          <button className="rounded-md bg-brand px-5 font-semibold text-[var(--bg)]">Check</button>
        </form>
      </div>
      {raw && !num && <p role="alert" className="glass rounded-md p-4">That does not look like a SignalPost ID. Use the form SP-000123.</p>}
      {failed && <p role="alert" className="glass rounded-md p-4">The check could not be completed. Try again shortly.</p>}
      {num && !failed && !rec && <p role="status" className="glass rounded-md p-4"><span className="chip">Not found</span> No published story has the ID {formatPublicId(num)}.</p>}
      {rec && (
        <div className="glass rounded-lg p-5" role="status">
          <p className="flex flex-wrap items-center gap-2"><span className="chip">{rec.status}</span><b>{formatPublicId(rec.public_id)}</b></p>
          {!removed && <h2 className="headline my-2 text-xl font-bold">{rec.title}</h2>}
          <p className="text-[var(--text2)]">{STATUS_TEXT[rec.status]}</p>
          {rec.published_at && <p className="mt-1 text-sm text-[var(--muted)]">First published {new Date(rec.published_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>}
          {rec.events.length > 0 && <ul className="mt-3 text-sm">{rec.events.map((e, i) => <li key={i}>{FRIENDLY[e.action]} · {new Date(e.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</li>)}</ul>}
          {!removed && rec.slug && rec.lang && <Link href={articlePath(rec.lang, rec.slug)} className="mt-3 inline-block text-brand underline">Open the story</Link>}
        </div>
      )}
      <p className="px-2 text-sm text-[var(--muted)]">Verification confirms that a story was published here and its current status. It does not say whether the story is accurate.</p>
    </div>
  );
}
