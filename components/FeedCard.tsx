import Link from 'next/link';
import { articlePath, config } from '@/lib/config';
import TimeAgo from './TimeAgo';
import LogoMark from './LogoMark';
import { shortCode } from '@/lib/shortcode';
import type { FeedItem } from '@/lib/articles';
import ActionRow from './ActionRow';
import PostMedia from './PostMedia';
import PostBody from './PostBody';

const LABEL: Record<string, string> = { article: 'Article', short: 'Post', image: 'Photo', video: 'Video', digest: 'Daily digest', live: 'Live', cricket: 'Cricket', locality: 'Local', poll: 'Poll' };
const VARIANT: Record<string, string> = {
  live: 'border-[var(--bl)]',
  cricket: 'bg-[linear-gradient(135deg,var(--sf),transparent)]',
  locality: 'border-dashed border-[var(--bl)]',
  digest: 'border-l-4 border-l-[var(--bl)]',
};

// One post on the timeline: who posted it, when (date, time and how long ago), the text, the picture or video, then the actions.
export default function FeedCard({ a }: { a: FeedItem }) {
  const href = articlePath(a.lang, a.slug);
  const views = a.views ?? 0;
  const cover = a.cover_url ?? (a.cover_id ? `/media/${a.cover_id}?w=1200` : null);
  const live = a.format === 'live' || a.format === 'cricket';
  const isShort = a.format === 'short';

  return (
    <li className="reveal relative">
      <article className={`fc post ${isShort ? 'sh' : ''} ${VARIANT[a.format] ?? ''}`}>
        <header className="post-head">
          <LogoMark size={44} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="post-who">
              <b>{config.brand}</b>
              {a.category && <><span aria-hidden="true">·</span><span className="truncate">{a.category}</span></>}
            </div>
            <TimeAgo iso={a.published_at} full className="post-when" />
          </div>
          {live
            ? <span className="chip inline-flex items-center gap-1.5 !text-[var(--bl)]"><span className="pulse" aria-hidden="true" />Live</span>
            : LABEL[a.format] && a.format !== 'article' && a.format !== 'short' ? <span className="chip">{LABEL[a.format]}</span> : null}
        </header>

        <Link href={href} lang={a.lang} className="post-text">
          {isShort ? <p className="post-short">{a.title}</p> : <h2 className="post-title">{a.title}</h2>}
          {a.summary && <p className="post-sum">{a.summary}</p>}
        </Link>

        {a.article_id && (a.has_poll
          ? <PostBody articleId={a.article_id} lang={a.lang} autoOpen />
          : !isShort && (a.format === 'article' || a.format === 'digest') && <PostBody articleId={a.article_id} lang={a.lang} />)}
        {cover && <PostMedia cover={cover} videoId={a.video_id} secs={a.video_secs} title={a.title} />}

        {a.article_id && (
          <ActionRow title={a.title} articleId={a.article_id} href={href} code={a.public_id ? shortCode('A', a.public_id) : undefined} reactions={a.reactions ?? 0} comments={a.comments ?? 0} views={views} />
        )}
      </article>
    </li>
  );
}
