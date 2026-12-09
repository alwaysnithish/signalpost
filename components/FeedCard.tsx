import Link from 'next/link';
import type { ReactNode } from 'react';
import { articlePath, config } from '@/lib/config';
import TimeAgo from './TimeAgo';
import { shortCode } from '@/lib/shortcode';
import type { FeedItem } from '@/lib/articles';
import ActionRow from './ActionRow';

const LABEL: Record<string, string> = { article: 'Article', short: 'Short post', image: 'Photo story', video: 'Video', digest: 'Daily digest', live: 'Live', cricket: 'Cricket', locality: 'Local', poll: 'Poll' };
const VARIANT: Record<string, string> = {
  live: 'border-[var(--er)]',
  cricket: 'bg-[linear-gradient(135deg,var(--sf),transparent)]',
  locality: 'border-dashed border-[var(--bl)]',
  digest: 'border-l-4 border-l-[var(--bl)]',
};
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

function SignalBars({ n }: { n: number }) {
  const level = n > 10000 ? 4 : n > 1000 ? 3 : n > 100 ? 2 : 1;
  return (
    <span className="sig" aria-hidden="true">
      {[1, 2, 3, 4].map((i) => <i key={i} className={i <= level ? 'on' : ''} style={{ height: 4 + i * 4 }} />)}
    </span>
  );
}

export default function FeedCard({ a }: { a: FeedItem }) {
  const href = articlePath(a.lang, a.slug);
  const views = a.views ?? 0;
  const cover = a.cover_url ?? (a.cover_id ? `/media/${a.cover_id}?w=800` : null);
  const live = a.format === 'live' || a.format === 'cricket';
  // Header line, like a post on a timeline: who, what section, how long ago.
  const head: ReactNode = (
    <div className="flex items-center gap-2.5">
      <span className="fc-av" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24"><rect x="3" y="14" width="4" height="7" rx="1" fill="currentColor" /><rect x="10" y="9" width="4" height="12" rx="1" fill="currentColor" /><rect x="17" y="3" width="4" height="18" rx="1" fill="currentColor" /></svg>
      </span>
      <div className="fc-meta min-w-0 flex-1">
        <span className="fc-brand shrink-0">{config.brand}</span>
        {a.category && <><span aria-hidden="true" className="shrink-0">·</span><span className="min-w-0 truncate">{a.category}</span></>}
        <span aria-hidden="true" className="shrink-0">·</span>
        <TimeAgo iso={a.published_at} lang={a.lang} className="shrink-0 whitespace-nowrap" />
      </div>
      {live && <span className="chip inline-flex items-center gap-1.5 !text-[var(--er)]"><span className="pulse" aria-hidden="true" />Live</span>}
      {!live && a.format !== 'article' && LABEL[a.format] && <span className="chip">{LABEL[a.format]}</span>}
    </div>
  );
  const actions = a.article_id ? (
    <ActionRow articleId={a.article_id} href={href} code={a.public_id ? shortCode('A', a.public_id) : undefined} reactions={a.reactions ?? 0} comments={a.comments ?? 0} views={views} />
  ) : null;

  if (a.format === 'short') {
    return (
      <li className="reveal relative">
        <article className="fc sh">
          {head}
          <Link href={href} lang={a.lang} className="block">
            <p className="big mt-3 text-[1.45rem] leading-snug">{a.title}</p>
            {a.summary && <p className="fc-sum">{a.summary}</p>}
          </Link>
          {actions}
        </article>
      </li>
    );
  }

  return (
    <li className="reveal relative">
      <article className={`fc ${VARIANT[a.format] ?? ''}`}>
        {head}
        {/* Text first, then the picture below it. */}
        <Link href={href} lang={a.lang} className="block">
          <h2 className="headline">{a.title}</h2>
          {a.summary && <p className="fc-sum">{a.summary}</p>}
          {cover && (
            <div className="fc-media">
              {/* Real uploaded photo only. No placeholder when a story has no cover. */}
              <img src={cover} alt="" loading="lazy" decoding="async" />
              {a.format === 'video' && (
                <span className="fc-play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
              )}
            </div>
          )}
        </Link>
        {actions}
      </article>
    </li>
  );
}
