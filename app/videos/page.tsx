import Link from 'next/link';
import { videos } from '@/lib/articles';
import { articlePath } from '@/lib/config';
import TimeAgo from '@/components/TimeAgo';
import { fmtDur } from '@/components/TopStories';

export const metadata = { title: 'Videos', description: 'Video reports and clips.' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: { l?: string } }) {
  const lang = searchParams.l === 'te' ? 'te' : 'en';
  const items = await videos(lang).catch(() => null);
  const t = lang === 'te' ? { h: 'వీడియోలు', empty: 'ఇంకా వీడియోలు లేవు.', err: 'వీడియోలు లోడ్ కాలేదు.' } : { h: 'Videos', empty: 'No videos yet. New video reports will appear here.', err: 'Videos could not be loaded. Try again in a moment.' };
  return (
    <div lang={lang} className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-[2rem]">{t.h}</h1>
        <nav aria-label="Language" className="flex gap-1 text-sm font-medium">
          <Link href="/videos" className={`rounded-md px-2.5 py-1 ${lang === 'en' ? 'bg-[var(--soft)] font-semibold' : 'text-[var(--t2)] hover:bg-[var(--soft)]'}`}>EN</Link>
          <Link href="/videos?l=te" lang="te" className={`rounded-md px-2.5 py-1 ${lang === 'te' ? 'bg-[var(--soft)] font-semibold' : 'text-[var(--t2)] hover:bg-[var(--soft)]'}`}>తెలుగు</Link>
        </nav>
      </div>
      {items === null && <p role="alert" className="glass rounded-xl p-4">{t.err}</p>}
      {items && items.length === 0 && <p className="glass rounded-xl p-4">{t.empty}</p>}
      <ul className="video-grid">
        {(items ?? []).map((a) => {
          const img = a.cover_url ?? (a.cover_id ? `/media/${a.cover_id}?w=800` : null);
          return (
            <li key={a.lang + a.slug}>
              <Link href={articlePath(a.lang, a.slug)} lang={a.lang} className="vcard group">
                <div className="fc-media">
                  {img ? <img src={img} alt="" loading="lazy" decoding="async" /> : null}
                  <span className="fc-play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
                  {a.video_secs ? <span className="dur">{fmtDur(a.video_secs)}</span> : null}
                </div>
                <h2 className="headline">{a.title}</h2>
                <p className="mt-1 text-[13px] text-[var(--mu)]">{a.category ? `${a.category} · ` : ''}<TimeAgo iso={a.published_at} lang={a.lang} /></p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
