import { config } from '@/lib/config';

// "Raw Signal" in two weights so it reads as two words; any other brand name is shown plainly.
export default function Wordmark({ className = '' }: { className?: string }) {
  const m = /^(Raw)\s?(Signal)$/.exec(config.brand);
  return (
    <span className={className} style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
      {m ? <><span style={{ fontWeight: 500 }}>{m[1]}</span>{' '}<span style={{ fontWeight: 800 }}>{m[2]}</span></> : config.brand}
    </span>
  );
}
