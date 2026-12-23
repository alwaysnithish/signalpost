'use client';
import ShareMenu from './ShareMenu';

// Kept for older pages: a single share icon with the menu behind it.
export default function ShareBar({ title, code }: { title: string; compact?: boolean; code?: string }) {
  return <ShareMenu title={title} code={code} />;
}
