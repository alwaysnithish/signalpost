'use client';
import { useEffect } from 'react';

// "/" jumps to search from anywhere (not while typing in a field).
export default function Shortcuts() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || t?.closest('input, textarea, select, [contenteditable=true]')) return;
      const el = document.querySelector<HTMLInputElement>('input[type=search][name=q]');
      if (el && el.offsetParent) { e.preventDefault(); el.focus(); }
    };
    addEventListener('keydown', on); return () => removeEventListener('keydown', on);
  }, []);
  return null;
}
