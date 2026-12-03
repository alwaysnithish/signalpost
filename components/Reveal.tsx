'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Adds .in to .reveal elements as they scroll into view, on every page and after every navigation.
export default function Reveal() {
  const path = usePathname();
  useEffect(() => {
    const show = (e: Element) => e.classList.add('in');
    if (!('IntersectionObserver' in window)) { document.querySelectorAll('.reveal').forEach(show); return; }
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
    const scan = () => document.querySelectorAll('.reveal:not(.in)').forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [path]);
  return null;
}
