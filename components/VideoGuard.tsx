'use client';
import { useEffect } from 'react';
// @ts-ignore react-dom/client ships no types in this project
import { createRoot } from 'react-dom/client';
type Root = { render(n: React.ReactNode): void; unmount(): void };
import SecurePlayer from './SecurePlayer';

// Replaces every uploaded video inside an article with the secure player (no download button, no right-click save, no picture-in-picture).
export default function VideoGuard() {
  useEffect(() => {
    const roots: Root[] = [];
    document.querySelectorAll<HTMLVideoElement>('.article video[src^="/media/"]').forEach((el) => {
      if (el.dataset.sp) return;
      el.dataset.sp = '1';
      const holder = document.createElement('div');
      const poster = el.getAttribute('poster') ?? undefined;
      el.replaceWith(holder);
      const root = createRoot(holder);
      root.render(<SecurePlayer src={el.getAttribute('src')!} poster={poster} />);
      roots.push(root);
    });
    return () => { setTimeout(() => roots.forEach((r) => r.unmount()), 0); };
  }, []);
  return null;
}
