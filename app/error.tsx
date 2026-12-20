'use client';
import { useEffect } from 'react';
import LogoMark from '@/components/LogoMark';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div role="alert" className="glass mx-auto max-w-xl space-y-4 rounded-2xl p-8 text-center">
      <LogoMark size={56} className="mx-auto" />
      <h1 className="text-[1.8rem]">Something went wrong</h1>
      <p className="text-[var(--t2)]">This page could not be shown. Please try again in a moment.</p>
      <button onClick={reset} className="rounded-full bg-brand px-6 py-2 font-semibold text-[var(--bg)]">Try again</button>
    </div>
  );
}
