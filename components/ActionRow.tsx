








'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import HideButton from './HideButton';

type S = { counts: Record<string, number>; mine: string | null; saved: boolean; signedIn: boolean };
const I = ({ d }: { d: string }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const LIKE = 'M7 22V11l5-9c2 0 3 1 3 3v4h5l-2 11zM3 11h4v11H3z';
const MSG = 'M21 12a8 8 0 0 1-11.5 7L3 21l2-5.5A8 8 0 1 1 21 12z';
const BARS = 'M5 20V10M12 20V4M19 20v-7';
const MARK = 'M6 3h12v18l-6-4-6 4z';
const SHARE = 'M4 12v8h16v-8M12 3v13M7 8l5-5 5 5';

// Short numbers like the artifact: 999, 1.2K, 40.2K
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

export default function ActionRow({ articleId, href, code, reactions, comments, views }: { articleId: string; href: string; code?: string; reactions: number; comments: number; views: number }) {
  const [s, setS] = useState<S | null>(null);
  const [note, setNote] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  // Lazy: a card asks for its own like/save state only when it is about to be seen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const load = () => fetch(`/api/react?article_id=${articleId}`, { cache: 'no-store' }).then((r) => r.json()).then(setS).catch(() => {});
    if (!('IntersectionObserver' in window)) { load(); return; }
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [articleId]);

  async function act(kind: 'like' | 'save') {
    const r = await fetch('/api/react', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article_id: articleId, kind }) });
    if (r.status === 401) { location.href = '/login'; return; }
    if (r.ok) setS(await r.json()); else setNote('Please try again in a moment.');
  }
  async function share() {
    const url = code ? `${location.origin}/s/${code}` : location.origin + href; // permanent short link
    if (navigator.share) { try { await navigator.share({ url, title: document.title }); } catch {} return; }
    navigator.clipboard?.writeText(url);
    setNote('Link copied');
    setTimeout(() => setNote(''), 1500);
  }

  const signedOut = s !== null && !s.signedIn;
  const likes = s ? (s.counts.like ?? 0) : reactions;
  const btn = (on: boolean) => `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] tabular-nums transition active:scale-95 hover:bg-[var(--sf)] ${on ? 'font-bold text-[var(--bl)]' : 'text-[var(--mu)]'}`;

  return (
    <div ref={ref} className="mt-2 -mx-2 flex items-center justify-between" aria-label="Actions">
      <button type="button" onClick={() => act('like')} aria-pressed={s?.mine === 'like'} title={signedOut ? 'Sign in to react' : undefined} className={btn(s?.mine === 'like')}>
        <I d={LIKE} />{short(likes)}<span className="sr-only">likes</span>
      </button>
      <Link href={`${href}#comments`} className={btn(false)}><I d={MSG} />{short(comments)}<span className="sr-only">comments</span></Link>
      <span className={btn(false)} aria-label={`${views} ${views === 1 ? 'view' : 'views'}`}><I d={BARS} />{short(views)}</span>
      <button type="button" onClick={() => act('save')} aria-pressed={!!s?.saved} title={signedOut ? 'Sign in to save' : undefined} className={btn(!!s?.saved)}>
        <I d={MARK} /><span className="hidden sm:inline">{s?.saved ? 'Saved' : 'Save'}</span>
      </button>
      <button type="button" onClick={share} className={btn(false)}><I d={SHARE} /><span className="hidden sm:inline">Share</span></button>
      {note && <span role="status" className="text-xs text-[var(--mu)]">{note}</span>}
      <span><HideButton articleId={articleId} /></span>
    </div>
  );
}
