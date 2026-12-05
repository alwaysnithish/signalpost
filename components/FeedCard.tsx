import Link from 'next/link';
import type { ReactNode } from 'react';
import { articlePath } from '@/lib/config';
import { timeAgo } from '@/lib/time';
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
  const cover = a.cover_id ? `/media/${a.cover_id}?w=800` : null;
  const head: ReactNode = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {(a.format === 'live' || a.format === 'cricket') && <span className="pulse" aria-hidden="true" />}
      <span className="tp">{LABEL[a.format] ?? 'Article'}</span>
      {a.category && <span className="chip">{a.category}</span>}
      <time dateTime={a.published_at} className="text-[var(--mu)]">{timeAgo(a.published_at, a.lang)}</time>
    </div>
  );
  const actions = a.article_id ? (
    <ActionRow articleId={a.article_id} href={href} reactions={a.reactions ?? 0} comments={a.comments ?? 0} views={views} />
  ) : null;

  if (a.format === 'short') {
    return (
      <li className="reveal relative">
        <div className="fc sh">
          <Link href={href} lang={a.lang} className="block">
            {head}
            <p className="big my-2 text-[1.4rem] leading-snug">{a.title}</p>
            {a.summary && <p className="text-[var(--t2)]">{a.summary}</p>}
          </Link>
          {actions}
        </div>
      </li>
    );
  }

  return (
    <li className="reveal relative">
      <div className={`fc ${VARIANT[a.format] ?? ''}`}>
        <div className="flex gap-4">
          <Link href={href} lang={a.lang} className="min-w-0 flex-1">
            {head}
            <h2 className="headline mt-1.5">{a.title}</h2>
            {a.summary && <p className="mt-1 line-clamp-2 text-[var(--t2)]">{a.summary}</p>}
            <p className="mt-2 flex items-center gap-2 text-sm text-[var(--mu)]">
              <SignalBars n={views} />{short(views)} reads
            </p>
          </Link>
          {cover && (
            // Real uploaded photo only. No placeholder when a story has no cover.
            <img src={cover} alt="" loading="lazy" className="aspect-[4/3] w-28 flex-none rounded object-cover sm:w-36" />
          )}
        </div>
        {actions}
      </div>
    </li>
  );
}
