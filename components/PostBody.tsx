'use client';
import { useEffect, useState } from 'react';
import VideoGuard from './VideoGuard';
import PollMount from './PollMount';

// "Read full article" opens the whole post inside the feed, the way a long post expands on a timeline.
export default function PostBody({ articleId, label = 'Read full article', lang, autoOpen = false }: { articleId: string; label?: string; lang: string; autoOpen?: boolean }) {
  const [state, setState] = useState<'closed' | 'loading' | 'open' | 'error'>('closed');
  const [html, setHtml] = useState('');

  async function open() {
    if (html) { setState('open'); return; }
    setState('loading');
    try {
      const r = await fetch(`/api/post/${articleId}`);
      if (!r.ok) throw new Error();
      const j = await r.json();
      setHtml(j.html as string);
      setState('open');
    } catch { setState('error'); }
  }

  useEffect(() => { if (autoOpen) open(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === 'open') {
    return (
      <div className="post-full">
        <div lang={lang} className="article" dangerouslySetInnerHTML={{ __html: html || '<p>No more text in this post.</p>' }} />
        <VideoGuard />
        <PollMount />
        <button type="button" className="post-more" onClick={() => setState('closed')}>Show less</button>
      </div>
    );
  }
  return (
    <div className="post-more-row">
      <button type="button" className="post-more" onClick={open} disabled={state === 'loading'}>
        {state === 'loading' ? 'Opening…' : label}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {state === 'error' && <span role="alert" className="text-sm text-[var(--mu)]">Could not open it. Try again.</span>}
    </div>
  );
}
