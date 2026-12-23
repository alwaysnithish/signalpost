'use client';
import { useEffect } from 'react';
// @ts-ignore react-dom/client ships no types in this project
import { createRoot } from 'react-dom/client';
type Root = { render(n: React.ReactNode): void; unmount(): void };
import PollCard from './PollCard';

// Turns every poll block (<figure class="poll" data-poll-id="…">) inside a post into a live poll.
export default function PollMount() {
  useEffect(() => {
    const roots: Root[] = [];
    document.querySelectorAll<HTMLElement>('.article figure.poll[data-poll-id]').forEach((el) => {
      if (el.dataset.mounted) return;
      el.dataset.mounted = '1';
      const holder = document.createElement('div');
      el.replaceChildren(holder);
      const root = createRoot(holder);
      root.render(<PollCard id={el.dataset.pollId!} />);
      roots.push(root);
    });
    return () => { setTimeout(() => roots.forEach((r) => r.unmount()), 0); };
  }, []);
  return null;
}
