'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

// Feedback for a slow page change: a thin line that only appears if the next page takes longer than a moment, so fast changes show nothing.
export default function RouteProgress() {
  const path = usePathname();
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(false); }, [path]);
  useEffect(() => {
    let t1: ReturnType<typeof setTimeout>, t2: ReturnType<typeof setTimeout>;
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest('a'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href); if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      clearTimeout(t1); clearTimeout(t2); t1 = setTimeout(() => setOn(true), 180); t2 = setTimeout(() => setOn(false), 6000);
    };
    document.addEventListener('click', click, true);
    return () => { document.removeEventListener('click', click, true); clearTimeout(t1); clearTimeout(t2); };
  }, []);
  return on ? <div className="route-progress" role="progressbar" aria-label="Loading" /> : null;
}
