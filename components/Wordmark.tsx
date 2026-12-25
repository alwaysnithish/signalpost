import { config } from '@/lib/config';

// "RawSignal" set in two weights (Raw light, Signal heavy); any other brand name is shown plainly.
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={className}>
      <img src="/logo-wordmark.svg" alt="RawSignal" height={28} style={{ height: 28, width: 'auto' }} className="logo-light" />
      <img src="/logo-wordmark-dark.svg" alt="RawSignal" height={28} style={{ height: 28, width: 'auto' }} className="logo-dark" />
    </span>
  );
}
