import Link from 'next/link';
import { articlePath } from '@/lib/config';
import type { FeedItem } from '@/lib/articles';
import TimeAgo from './TimeAgo';

const img = (a: FeedItem, w = 1600) => a.cover_url ?? (a.cover_id ? `/media/${a.cover_id}?w=${w}` : null);
export const fmtDur = (s: number) => { const m = Math.floor(s / 60), x = s % 60; return s >= 3600 ? `${Math.floor(s / 3600)}:${String(m % 60).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

// The lead story with a large picture and headline on it, and three more below. Makes the top of the page read like a front page.
export default function TopStories({ hero, side, lang }: { hero: FeedItem; side: FeedItem[]; lang: 'en' | 'te' }) {
  const hi = img(hero);
  return (
    <section aria-label={lang === 'te' ? 'ముఖ్యమైన వార్తలు' : 'Top stories'} className="space-y-3">
      <Link href={articlePath(hero.lang, hero.slug)} lang={hero.lang} className="hero-card">
        {hi && <img src={hi} alt="" loading="eager" decoding="async" fetchPriority="high" />}
        {(hero.format === 'video' || hero.video_secs) && <span className="hero-play" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>}
        <div className="hero-body">
          {hero.category && <span className="hero-tag">{hero.category}</span>}
          <h2 className="headline">{hero.title}</h2>
          <p className="mt-2 text-[13px] text-white/80"><TimeAgo iso={hero.published_at} lang={hero.lang} /></p>
        </div>
        {hero.video_secs ? <span className="dur" style={{ right: '1rem', bottom: '1rem', top: 'auto' }}>{fmtDur(hero.video_secs)}</span> : null}
      </Link>
      {side.length > 0 && (
        <ul className="top-side list-none space-y-2 p-0">
          {side.map((a) => {
            const t = img(a, 400);
            return (
              <li key={a.lang + a.slug}>
                <Link href={articlePath(a.lang, a.slug)} lang={a.lang} className="mini">
                  {t && <span className="thumb"><img src={t} alt="" loading="lazy" decoding="async" /></span>}
                  <span className="flex min-w-0 flex-1 flex-col self-stretch">
                    <h3>{a.title}</h3>
                    <span className="mt-auto block pt-1.5 text-[12.5px] text-[var(--mu)]">{a.category ? `${a.category} · ` : ''}<TimeAgo iso={a.published_at} lang={a.lang} /></span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
