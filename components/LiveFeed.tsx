'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import TimeAgo from './TimeAgo';
import PostMedia from './PostMedia';

type Team = { name: string; score: string; overs?: string };
type Score = { a?: Team; b?: Team; note?: string; batting?: string };
export type Upd = { id: number; body: string; kind: string; pinned: boolean; image: string | null; created_at: string };

const CLOCK = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const span = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };

// The whole event page: header, optional scoreboard, pinned moment and the timeline. New updates arrive by themselves.
export default function LiveFeed({ eventId, title, topic, summary, startedAt, endedAt, initial, status: s0, score: sc0 }: {
  eventId: string; title: string; topic: string; summary: string | null; startedAt: string | null; endedAt: string | null; initial: Upd[]; status: string; score: Score;
}) {
  const [ups, setUps] = useState<Upd[]>(initial);
  const [status, setStatus] = useState(s0);
  const [score, setScore] = useState<Score>(sc0);
  const [ended, setEnded] = useState(endedAt);
  const [now, setNow] = useState(() => Date.now());
  const last = useRef(initial.reduce((m, u) => Math.max(m, u.id), 0));

  const refetch = useCallback(() => fetch(`/api/live?event=${eventId}&full=1`, { cache: 'no-store' }).then((r) => r.json()).then((j) => {
    if (j.updates) { setUps(j.updates); last.current = (j.updates as Upd[]).reduce((m, u) => Math.max(m, u.id), 0); }
    if (j.status) setStatus(j.status);
  }).catch(() => {}), [eventId]);

  useEffect(() => {
    if (status === 'ended') return;
    let es: EventSource | null = null, poll: ReturnType<typeof setInterval> | undefined;
    const take = (list: Upd[]) => setUps((cur) => {
      const have = new Set(cur.map((u) => u.id));
      const fresh = list.filter((u) => !have.has(u.id));
      if (fresh.length) last.current = Math.max(last.current, ...fresh.map((u) => u.id));
      return fresh.length ? [...fresh.reverse(), ...cur].slice(0, 150) : cur;
    });
    const state = (j: { status: string; score: Score; n: number; pin: string | null }) => {
      setStatus(j.status); if (j.score) setScore(j.score);
      if (j.status === 'ended') setEnded(new Date().toISOString());
      setUps((cur) => {
        const pinned = cur.find((u) => u.pinned)?.id ?? null;
        if (Math.min(j.n, 100) !== Math.min(cur.length, 100) && cur.length < 100 || String(pinned ?? '') !== String(j.pin ?? '')) refetch(); // something was deleted or pinned
        return cur;
      });
    };
    const startPolling = () => { poll ??= setInterval(() => { if (!document.hidden) fetch(`/api/live?event=${eventId}&since=${last.current}`, { cache: 'no-store' }).then((r) => r.json()).then((j) => { take(j.updates ?? []); if (j.status) setStatus(j.status); if (j.score) setScore(j.score); }).catch(() => {}); }, 5000); };
    if ('EventSource' in window) {
      es = new EventSource(`/api/live/stream?event=${eventId}&since=${last.current}`);
      es.addEventListener('updates', (e) => take(JSON.parse((e as MessageEvent).data)));
      es.addEventListener('state', (e) => state(JSON.parse((e as MessageEvent).data)));
      es.onerror = () => { es?.close(); es = null; startPolling(); };
    } else startPolling();
    return () => { es?.close(); clearInterval(poll); };
  }, [eventId, status, refetch]);

  useEffect(() => { if (status !== 'live') return; const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, [status]);

  const teams = [score.a, score.b].filter((t): t is Team => !!t?.name);
  const pinned = ups.find((u) => u.pinned);
  const rest = ups.filter((u) => !u.pinned);
  const began = startedAt ? new Date(startedAt).getTime() : null;
  const finish = ended ? new Date(ended).getTime() : null;

  const item = (u: Upd, pin = false) => (
    <li key={u.id} className={`lv-item ${u.kind} ${pin ? 'pin' : ''}`}>
      <div className="lv-time"><b>{CLOCK.format(new Date(u.created_at)).toUpperCase()}</b><span>{DAY.format(new Date(u.created_at))}</span></div>
      <div className="lv-card">
        {(pin || u.kind !== 'update') && <p className="lv-tag">{pin ? 'Pinned' : u.kind === 'key' ? 'Key moment' : 'Breaking'}</p>}
        <p className="lv-body">{u.body}</p>
        {u.image && <PostMedia cover={u.image} title={u.body.slice(0, 80)} />}
        <p className="lv-ago"><TimeAgo iso={u.created_at} /></p>
      </div>
    </li>
  );

  return (
    <div>
      <header className="lv-head">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`live-badge ${status}`}>{status === 'live' && <span className="pulse" aria-hidden="true" />}{status === 'live' ? 'LIVE' : status === 'scheduled' ? 'UPCOMING' : 'ENDED'}</span>
          <span className="chip capitalize">{topic}</span>
          {began && status === 'live' && <span className="text-sm text-[var(--mu)]">Started {CLOCK.format(new Date(began)).toUpperCase()} · {span(now - began)} ago</span>}
          {status === 'ended' && began && finish && <span className="text-sm text-[var(--mu)]">Lasted {span(finish - began)}</span>}
        </div>
        <h1 className="art-title !mt-3">{title}</h1>
        {summary && <p className="art-dek !mt-2">{summary}</p>}
      </header>

      {teams.length > 0 && (
        <section aria-label="Scoreboard" className="lv-score">
          {teams.map((t, i) => (
            <div key={t.name} className={score.batting === (i === 0 ? 'a' : 'b') ? 'on' : ''}><span>{t.name}</span><b>{t.score}</b>{t.overs && <small>({t.overs})</small>}</div>
          ))}
          {score.note && <p>{score.note}</p>}
        </section>
      )}

      {status === 'ended' && <p className="lv-ended">This event has ended. The timeline below is the full record.</p>}
      {status === 'scheduled' && <p className="lv-ended">This event has not started yet. This page will start filling in as soon as it does.</p>}

      <ol className="lv-list" aria-live="polite" aria-label="Updates, newest first">
        {pinned && item(pinned, true)}
        {rest.map((u) => item(u))}
      </ol>
      {ups.length === 0 && status !== 'scheduled' && <p className="p-6 text-center text-[var(--mu)]">No updates yet. The first one will appear here.</p>}
    </div>
  );
}
