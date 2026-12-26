import { WORD_VIEWBOX, WORD_ASPECT, WORD_RAW, WORD_PILL, WORD_LETTERS } from '@/lib/brandMark';

// "RAW SIGNAL" as drawn in the brand artwork: RAW in black italic, SIGNAL white on a blue pill. Sized by the surrounding font size, so the
// existing text-[22px] sm:text-[27px] classes still control it. RAW turns white on dark pages (--logo-raw).
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', lineHeight: 1 }}>
      <svg viewBox={WORD_VIEWBOX} role="img" aria-label="RawSignal" style={{ height: '1.2em', width: `${(1.2 * WORD_ASPECT).toFixed(3)}em` }}>
        <path d={WORD_RAW} fillRule="evenodd" style={{ fill: 'var(--logo-raw, #0a0a0a)' }} />
        <path d={WORD_PILL} fillRule="evenodd" style={{ fill: 'var(--logo-pill, #0038fa)' }} />
        <path d={WORD_LETTERS} fillRule="evenodd" fill="#fff" />
      </svg>
    </span>
  );
}
