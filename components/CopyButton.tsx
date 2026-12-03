'use client';
export default function CopyButton({ text }: { text: string }) {
  return <button type="button" onClick={() => navigator.clipboard?.writeText(text)} className="rounded-full border border-[var(--line)] px-3 py-1 text-sm font-semibold hover:bg-[var(--soft)]">Copy</button>;
}
