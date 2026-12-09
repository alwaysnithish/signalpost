import { config } from '@/lib/config';

// "RawSignal" is set in two weights so the name reads as two words; any other brand name is shown plainly.
export default function Wordmark({ className = '' }: { className?: string }) {
  const m = /^(Raw)(Signal)$/.exec(config.brand);
  return (
    <span className={className} style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
      {m ? <><span style={{ fontWeight: 500 }}>{m[1]}</span><span style={{ fontWeight: 800 }}>{m[2]}</span></> : config.brand}
    </span>
  );
}
