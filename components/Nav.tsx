'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

const icon = (c: ReactNode) => <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{c}</svg>;
const ITEMS = {
  home: { href: '/', label: 'Home', icon: icon(<path d="M3 11l9-8 9 8v10H4z" />) },
  search: { href: '/search', label: 'Search', icon: icon(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>) },
  topics: { href: '/topics', label: 'Topics', icon: icon(<path d="M4 6h16M4 12h16M4 18h10" />) },
  videos: { href: '/videos', label: 'Videos', icon: icon(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9.4v5.2l4.4-2.6z" fill="currentColor" stroke="none" /></>) },
  live: { href: '/live', label: 'Live', icon: icon(<><circle cx="12" cy="12" r="2" /><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10" /></>) },
  digest: { href: '/daily-digest', label: 'Daily Digest', icon: icon(<path d="M4 4h13v16H6a2 2 0 0 1-2-2zM17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h5" />) },
  communities: { href: '/communities', label: 'Communities', icon: icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a3.5 3.5 0 0 1 0 7M22 20c0-3-2-5-4-5.5" /></>) },
  polls: { href: '/polls', label: 'Polls', icon: icon(<path d="M5 20V10M12 20V4M19 20v-7" />) },
  verify: { href: '/verify', label: 'Verify', icon: icon(<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />) },
  notifications: { href: '/notifications', label: 'Alerts', icon: icon(<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />) },
  saved: { href: '/saved', label: 'Saved', icon: icon(<path d="M6 3h12v18l-6-4-6 4z" />) },
  profile: { href: '/profile', label: 'Profile', icon: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>) },
  studio: { href: '/studio', label: 'Studio', icon: icon(<path d="M3 3v18h18M7 15l4-5 3 3 5-7" />) },
  analytics: { href: '/admin/analytics', label: 'Analytics', icon: icon(<path d="M4 20V10M10 20V4M16 20v-6M22 20H2" />) },
  account: { href: '/account', label: 'Account', icon: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>) },
};
type K = keyof typeof ITEMS;
const here = (p: string, h: string) => (h === '/' ? p === '/' || p === '/te' : p.startsWith(h));
const MOBILE: K[] = ['home', 'videos', 'search', 'saved', 'notifications'];

export function LeftPanel({ unread = 0, roles = [] }: { unread?: number; roles?: string[] }) {
  const p = usePathname();
  const staff = roles.some((r) => ['writer', 'editor', 'publisher', 'admin'].includes(r));
  const isAdmin = roles.includes('admin');
  const create: K[] = [...(staff ? (['studio'] as K[]) : []), ...(isAdmin ? (['analytics'] as K[]) : [])];
  const groups: [string, K[]][] = [
    ['Explore', ['home', 'search', 'topics', 'videos', 'live', 'digest']],
    ['You', ['notifications', 'saved', 'communities', 'polls', 'profile']],
    ...(create.length ? [['Create', create] as [string, K[]]] : []),
  ];
  return (
    <nav aria-label="Main" className="panel">
      {groups.map(([g, keys]) => (
        <div key={g}>
          <div className="gh">{g}</div>
          {keys.map((k) => (
            <Link key={k} href={ITEMS[k].href} aria-current={here(p, ITEMS[k].href) ? 'page' : undefined} className="rl">
              <span className="ic">{ITEMS[k].icon}</span>{ITEMS[k].label}
              {k === 'notifications' && unread > 0 && <b className="ml-auto rounded-full bg-[var(--ac)] px-2 text-xs font-bold text-white" aria-label={`${unread} unread`}>{unread}</b>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const p = usePathname();
  const [unread, setUnread] = useState(0);
  useEffect(() => { fetch('/api/notifications/unread', { cache: 'no-store' }).then((r) => r.json()).then((j) => setUnread(j.unread ?? 0)).catch(() => {}); }, [p]);
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--card)] lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="flex">
        {MOBILE.map((k) => (
          <li key={k} className="flex-1">
            <Link href={ITEMS[k].href} aria-current={here(p, ITEMS[k].href) ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${here(p, ITEMS[k].href) ? 'text-brand' : 'text-[var(--muted)]'}`}>
              {ITEMS[k].icon}{ITEMS[k].label}
              {k === 'notifications' && unread > 0 && <b className="absolute right-3 top-1 rounded-full bg-[var(--ac)] px-1.5 text-[10px] font-bold text-white">{unread}</b>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  useEffect(() => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'); }, []);
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('sp_theme', next); } catch {}
    setTheme(next);
  }
  return (
    <button onClick={toggle} aria-label={theme === 'dark' ? 'Switch to white mode' : 'Switch to dark mode'} className="grid h-10 w-10 place-items-center rounded-md hover:bg-[var(--soft)]">
      {icon(theme === 'dark' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></> : <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />)}
    </button>
  );
}
