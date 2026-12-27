'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import FeedCard from './FeedCard';
import { useReactionState } from './ReactionState';
import type { FeedItem } from '@/lib/articles';

// Endless scrolling: when the reader nears the bottom the next 20 posts are fetched and added. A button is there too, for anyone who prefers it.
export default function MoreFeed({ next, fmt }: { next: string | null; fmt?: string }) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(next);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(false);
  const end = useRef<HTMLLIElement>(null), rx = useReactionState();

  const more = useCallback(async () => {
    if (!cursor || busy) return;
    setBusy(true); setErr(false);
    try {
      const r = await fetch(`/api/feed?before=${encodeURIComponent(cursor)}${fmt ? `&f=${fmt}` : ''}`);
      if (!r.ok) throw new Error();
      const j = (await r.json()) as { items: FeedItem[]; next: string | null };
      setItems((cur) => { const have = new Set(cur.map((x) => x.article_id)); return [...cur, ...j.items.filter((x) => !have.has(x.article_id))]; });
      setCursor(j.next);
      rx?.load(j.items.map((x) => x.article_id).filter(Boolean) as string[]);
    } catch { setErr(true); }
    setBusy(false);
  }, [cursor, busy, fmt, rx]);

  useEffect(() => {
    const el = end.current;
    if (!el || !cursor || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) more(); }, { rootMargin: '600px' });
    io.observe(el); return () => io.disconnect();
  }, [cursor, more]);

  return (
    <>
      {items.map((a) => <FeedCard key={a.lang + a.slug} a={a} />)}
      <li ref={end} className="more-feed">
        {cursor && <button type="button" className="post-more" onClick={more} disabled={busy}>{busy ? 'Loading…' : err ? 'Could not load. Try again' : 'Load more posts'}</button>}
        {!cursor && items.length > 0 && <span>You are up to date.</span>}
      </li>
    </>
  );
}
