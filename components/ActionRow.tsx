'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import HideButton from './HideButton';
import ShareMenu from './ShareMenu';
import FloatingLayer from './FloatingLayer';
import { useReactionState, type RState } from './ReactionState';

const I = ({ d }: { d: string }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const LIKE = 'M7 22V11l5-9c2 0 3 1 3 3v4h5l-2 11zM3 11h4v11H3z';
const MSG = 'M21 12a8 8 0 0 1-11.5 7L3 21l2-5.5A8 8 0 1 1 21 12z';
const BARS = 'M5 20V10M12 20V4M19 20v-7';
const MARK = 'M6 3h12v18l-6-4-6 4z';

export const REACTS: [string, string, string][] = [['like', '👍', 'Like'], ['love', '❤️', 'Love'], ['insightful', '💡', 'Insightful'], ['support', '🤝', 'Support'], ['sad', '😢', 'Sad'], ['angry', '😡', 'Angry']];
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}K` : String(n));

// The row under every post: react (tap to like, hold or hover to choose), the reactions summary (tap it to see who felt what), comments, views, save, share.
// Anyone can react. Saving and commenting need an account.
export default function ActionRow({ articleId, href, code, reactions, comments, views, title = '' }: { articleId: string; href: string; code?: string; reactions: number; comments: number; views: number; title?: string }) {
  const ctx = useReactionState();
  const [own, setOwn] = useState<RState | null>(null);
  const s = ctx ? ctx.map[articleId] ?? null : own;
  const setS = (n: RState) => (ctx ? ctx.set(articleId, n) : setOwn(n));
  const [note, setNote] = useState('');
  const [tray, setTray] = useState(false), [sum, setSum] = useState(false), [pop, setPop] = useState(false);
  const ref = useRef<HTMLDivElement>(null), likeBtn = useRef<HTMLButtonElement>(null), sumBtn = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(), held = useRef(false);

  // Without a feed around it (a post page) the row loads its own state when it comes into view.
  useEffect(() => {
    if (ctx) return;
    const el = ref.current; if (!el) return;
    const load = () => fetch(`/api/react?article_id=${articleId}`, { cache: 'no-store' }).then((r) => r.json()).then(setOwn).catch(() => {});
    if (!('IntersectionObserver' in window)) { load(); return; }
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el); return () => io.disconnect();
  }, [articleId, ctx]);

  async function act(kind: string) {
    setTray(false);
    if (kind !== 'save') { setPop(true); setTimeout(() => setPop(false), 450); navigator.vibrate?.(8); }
    const r = await fetch('/api/react', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article_id: articleId, kind }) });
    if (r.status === 401) { location.href = '/login'; return; }
    if (r.ok) { setS(await r.json()); setNote(''); } else setNote((await r.json().catch(() => ({}))).error ?? 'Please try again in a moment.');
  }
  const press = () => { held.current = false; timer.current = setTimeout(() => { held.current = true; setTray(true); navigator.vibrate?.(12); }, 420); };
  const release = () => clearTimeout(timer.current);
  const hoverOpen = (e: React.PointerEvent) => { if (e.pointerType === 'mouse') { clearTimeout(timer.current); timer.current = setTimeout(() => setTray(true), 450); } };

  const counts = s?.counts ?? {};
  const total = s ? Object.values(counts).reduce((a, n) => a + n, 0) : reactions;
  const ranked = REACTS.filter(([k]) => (counts[k] ?? 0) > 0).sort((x, y) => (counts[y[0]] ?? 0) - (counts[x[0]] ?? 0));
  const mine = REACTS.find(([k]) => k === s?.mine);
  const btn = (on: boolean) => `act-btn ${on ? 'on' : ''}`;

  return (
    <div ref={ref} className="act" aria-label="Actions">
      <button ref={likeBtn} type="button" aria-pressed={!!s?.mine} aria-label={mine ? `You reacted: ${mine[2]}. Tap to remove` : 'Like. Hold to choose another reaction'} title="Tap to like, hold to choose a reaction"
        onClick={() => { if (held.current) { held.current = false; return; } act(s?.mine ?? 'like'); }}
        onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerEnter={hoverOpen} onContextMenu={(e) => { e.preventDefault(); setTray(true); }}
        className={btn(!!s?.mine)}>
        <span className={pop ? 'act-pop' : ''}>{mine ? <span aria-hidden="true" className="act-emoji">{mine[1]}</span> : <I d={LIKE} />}</span>
        <span className="act-lbl">{mine ? mine[2] : 'Like'}</span>
      </button>
      <FloatingLayer anchor={likeBtn} open={tray} onClose={() => setTray(false)} label="Choose a reaction" align="start" sheet={false}>
        <div className="reaction-tray" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setTimeout(() => setTray(false), 250); }}>
          {REACTS.map(([k, e, l]) => <button key={k} type="button" role="menuitem" aria-label={l} data-on={s?.mine === k} onClick={() => act(k)}><span aria-hidden="true">{e}</span><small>{l}</small></button>)}
        </div>
      </FloatingLayer>

      {total > 0 && (
        <>
          <button ref={sumBtn} type="button" className="act-sum" aria-haspopup="dialog" aria-label={`${total} reactions. See the breakdown`} onClick={() => setSum((v) => !v)}>
            {ranked.length > 0 && <span className="stack" aria-hidden="true">{ranked.slice(0, 3).map(([k, e]) => <i key={k}>{e}</i>)}</span>}
            <span className="tabular-nums">{short(total)}</span>
          </button>
          <FloatingLayer anchor={sumBtn} open={sum} onClose={() => setSum(false)} label="Reactions" align="start">
            <div className="sum-pop">
              <p className="sum-h">Reactions · {total.toLocaleString('en-IN')}</p>
              {ranked.map(([k, e, l]) => (
                <div key={k} className="sum-row"><span aria-hidden="true" className="sum-e">{e}</span><span className="sum-l">{l}</span>
                  <span className="sum-bar"><i style={{ width: `${Math.max(4, Math.round(((counts[k] ?? 0) / total) * 100))}%` }} /></span><b className="tabular-nums">{counts[k]}</b></div>
              ))}
              {ranked.length === 0 && <p className="sum-l">Be the first to react.</p>}
            </div>
          </FloatingLayer>
        </>
      )}

      <Link href={`${href}#comments`} className={btn(false)}><I d={MSG} /><span className="tabular-nums">{comments > 0 ? short(comments) : ''}</span><span className="sr-only">{comments} comments</span></Link>
      <span className={btn(false)} aria-label={`${views} ${views === 1 ? 'view' : 'views'}`}><I d={BARS} /><span className="tabular-nums">{short(views)}</span></span>
      <button type="button" onClick={() => act('save')} aria-pressed={!!s?.saved} title={s && !s.signedIn ? 'Sign in to save' : undefined} className={btn(!!s?.saved)}>
        <I d={MARK} /><span className="act-lbl">{s?.saved ? 'Saved' : 'Save'}</span>
      </button>
      <ShareMenu title={title || (typeof document !== 'undefined' ? document.title : '')} href={href} code={code} />
      {note && <span role="status" className="text-xs text-[var(--mu)]">{note}</span>}
      <span className="act-hide"><HideButton articleId={articleId} /></span>
    </div>
  );
}
