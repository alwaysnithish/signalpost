'use client';
import { useEffect, useState } from 'react';

// A small round button that appears after you scroll. The ring around it fills as you read down the story (or the page), and a tap goes back to the top.
export default function BackToTop() {
  const [pct, setPct] = useState(0), [show, setShow] = useState(false);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const el = document.querySelector('.article') as HTMLElement | null;
      const top = el ? el.getBoundingClientRect().top + window.scrollY : 0, h = (el?.offsetHeight ?? document.documentElement.scrollHeight) - window.innerHeight * 0.5;
      setPct(Math.min(100, Math.max(0, ((window.scrollY + window.innerHeight * 0.4 - top) / Math.max(1, h)) * 100)));
      setShow(window.scrollY > 700);
    }); };
    on(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);
  const R = 19, C = 2 * Math.PI * R;
  return (
    <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" data-testid="back-to-top" tabIndex={show ? 0 : -1}
      className={`fixed right-3 z-30 grid h-12 w-12 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--tx)] shadow-lg transition-all duration-200 sm:right-5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 ${show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}>
      <svg width="48" height="48" viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="24" cy="24" r={R} fill="none" stroke="var(--ln)" strokeWidth="3" />
        <circle cx="24" cy="24" r={R} fill="none" stroke="var(--ac)" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
      </svg>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
    </button>
  );
}
