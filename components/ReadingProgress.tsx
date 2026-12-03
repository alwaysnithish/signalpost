'use client';
import { useEffect, useState } from 'react';

export default function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const f = () => { const h = document.documentElement, max = h.scrollHeight - innerHeight; setP(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0); };
    f();
    addEventListener('scroll', f, { passive: true });
    addEventListener('resize', f);
    return () => { removeEventListener('scroll', f); removeEventListener('resize', f); };
  }, []);
  return <div aria-hidden="true" className="fixed left-0 top-0 z-50 h-[3px] bg-[var(--bl)] transition-[width] duration-100" style={{ width: `${p}%` }} />;
}
