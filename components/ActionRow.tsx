








'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import HideButton from './HideButton';
import ShareMenu from './ShareMenu';
import FloatingLayer from './FloatingLayer';

type S = { counts: Record<string, number>; mine: string | null; saved: boolean; signedIn: boolean };
const I = ({ d }: { d: string }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const LIKE = 'M7 22V11l5-9c2 0 3 1 3 3v4h5l-2 11zM3 11h4v11H3z';
const MSG = 'M21 12a8 8 0 0 1-11.5 7L3 21l2-5.5A8 8 0 1 1 21 12z';
const BARS = 'M5 20V10M12 20V4M19 20v-7';
const MARK = 'M6 3h12v18l-6-4-6 4z';

const REACTS: [string, string, string][] = [['like', '👍', 'Like'], ['insightful', '💡', 'Insightful'], ['support', '🤝', 'Support'], ['sad', '😢', 'Sad'], ['angry', '😡', 'Angry']];

// Short numbers like the artifact: 999, 1.2K, 40.2K
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

export default function ActionRow({ articleId, href, code, reactions, comments, views, title = '' }: { articleId: string; href: string; code?: string; reactions: number; comments: number; views: number; title?: string }) {
  const [s, setS] = useState<S | null>(null);
  const [note, setNote] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const likeBtn = useRef<HTMLButtonElement>(null);
  const [tray, setTray] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const held = useRef(false);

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

  // Anyone can react; saving needs an account. Same reaction again removes it, a different one replaces it.
  async function act(kind: string) {
    setTray(false);
    const r = await fetch('/api/react', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article_id: articleId, kind }) });
    if (r.status === 401) { location.href = '/login'; return; }
    if (r.ok) { setS(await r.json()); setNote(''); } else setNote((await r.json().catch(() => ({}))).error ?? 'Please try again in a moment.');
  }
  // Tap = like (or take it back). Hold, or hover on a computer, = choose a reaction.
  const press = () => { held.current = false; timer.current = setTimeout(() => { held.current = true; setTray(true); }, 420); };
  const release = () => { clearTimeout(timer.current); };
  const hoverOpen = (e: React.PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(timer.current); timer.current = setTimeout(() => setTray(true), 500); } };
  const signedOut = s !== null && !s.signedIn;
  const total = s ? Object.values(s.counts).reduce((a, n) => a + n, 0) : reactions;
  const top = s ? REACTS.filter(([k]) => (s.counts[k] ?? 0) > 0).sort((x, y) => (s.counts[y[0]] ?? 0) - (s.counts[x[0]] ?? 0)).slice(0, 3) : [];
  const mineEmoji = REACTS.find(([k]) => k === s?.mine)?.[1];
  const btn = (on: boolean) => `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] tabular-nums transition active:scale-95 hover:bg-[var(--sf)] ${on ? 'font-bold text-[var(--bl)]' : 'text-[var(--mu)]'}`;

  return (
    <div ref={ref} className="mt-2 -mx-2 flex items-center justify-between" aria-label="Actions">
      <button ref={likeBtn} type="button" aria-pressed={!!s?.mine} aria-label={s?.mine ? 'Remove your reaction' : 'Like. Hold to choose another reaction'} title="Tap to like, hold to choose a reaction"
        onClick={() => { if (held.current) { held.current = false; return; } act(s?.mine ?? 'like'); }}
        onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerEnter={hoverOpen} onContextMenu={(e) => { e.preventDefault(); setTray(true); }}
        className={btn(!!s?.mine)}>
        {mineEmoji ? <span aria-hidden="true" className="text-[17px] leading-none">{mineEmoji}</span> : <I d={LIKE} />}
        {top.length > 1 && <span aria-hidden="true" className="-ml-0.5 text-[12px] tracking-tighter">{top.map(([, e]) => e).join('')}</span>}
        {short(total)}<span className="sr-only">reactions</span>
      </button>
      <FloatingLayer anchor={likeBtn} open={tray} onClose={() => setTray(false)} label="Choose a reaction" align="start" sheet={false}>
        <div className="reaction-tray" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setTimeout(() => setTray(false), 250); }}>
          {REACTS.map(([k, e, l]) => <button key={k} type="button" role="menuitem" onClick={() => act(k)} aria-label={l}><span aria-hidden="true">{e}</span><small>{l}</small></button>)}
        </div>
      </FloatingLayer>
      <Link href={`${href}#comments`} className={btn(false)}><I d={MSG} />{short(comments)}<span className="sr-only">comments</span></Link>
      <span className={btn(false)} aria-label={`${views} ${views === 1 ? 'view' : 'views'}`}><I d={BARS} />{short(views)}</span>
      <button type="button" onClick={() => act('save')} aria-pressed={!!s?.saved} title={signedOut ? 'Sign in to save' : undefined} className={btn(!!s?.saved)}>
        <I d={MARK} /><span className="hidden sm:inline">{s?.saved ? 'Saved' : 'Save'}</span>
      </button>
      <ShareMenu title={title || (typeof document !== 'undefined' ? document.title : '')} href={href} code={code} />
      {note && <span role="status" className="text-xs text-[var(--mu)]">{note}</span>}
      <span><HideButton articleId={articleId} /></span>
    </div>
  );
}
