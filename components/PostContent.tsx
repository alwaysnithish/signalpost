'use client';
import { useEffect, useState } from 'react';
import PostGallery from './PostGallery';
import VideoGuard from './VideoGuard';
import PollMount from './PollMount';
import type { Media } from '@/lib/feedMedia';

// The body of a post in the feed.
//   Closed: the pictures and videos (gallery), and a "Read full article" button when there is more text.
//   Open: the whole post right in the feed (text, tables, polls, embeds and every picture in its place). Nothing is repeated.
export default function PostContent({ articleId, lang, media, title, expandable, label = 'Read full article', autoOpen = false }: {
  articleId: string; lang: string; media: Media[]; title: string; expandable: boolean; label?: string; autoOpen?: boolean;
}) {
  const [state, setState] = useState<'closed' | 'loading' | 'open' | 'error'>('closed');
  const [html, setHtml] = useState('');
  async function open() {
    if (html) { setState('open'); return; }
    setState('loading');
    try {
      const r = await fetch(`/api/post/${articleId}`);
      if (!r.ok) throw new Error();
      setHtml(((await r.json()) as { html: string }).html);
      setState('open');
    } catch { setState('error'); }
  }
  useEffect(() => { if (autoOpen) open(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === 'open') {
    return (
      <div className="post-full">
        <div lang={lang} className="article" dangerouslySetInnerHTML={{ __html: html || '<p>No more text in this post.</p>' }} />
        <VideoGuard /><PollMount />
        {!autoOpen && <button type="button" className="post-more" onClick={() => setState('closed')}>Show less</button>}
      </div>
    );
  }
  return (
    <>
      <PostGallery items={media} title={title} />
      {expandable && (
        <div className="post-more-row">
          <button type="button" className="post-more" onClick={open} disabled={state === 'loading'}>
            {state === 'loading' ? 'Opening…' : label}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          {state === 'error' && <span role="alert" className="text-sm text-[var(--mu)]">Could not open it. Try again.</span>}
        </div>
      )}
    </>
  );
}
