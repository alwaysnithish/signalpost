'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

// The top bar. On phones and tablets it slides away while you read down the page and comes back as soon as you scroll up,
// so it never covers the story. On desktop it stays put.
export default function ScrollHeader({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const small = window.matchMedia('(max-width: 1023px)'); let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const y = window.scrollY, dy = y - last.current;
      if (!small.matches || y < 90) setHidden(false); else if (dy > 10) setHidden(true); else if (dy < -10) setHidden(false);
      last.current = y;
    }); };
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  // Sticky things below the header (the feed tabs) follow it up and down.
  useEffect(() => { document.documentElement.style.setProperty('--hdr-top', hidden ? '0px' : 'var(--hdr)'); }, [hidden]);
  return <header className="app-header" data-hidden={hidden ? 'true' : 'false'}>{children}</header>;
}
