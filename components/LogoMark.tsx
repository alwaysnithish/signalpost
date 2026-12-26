import { MARK_PATH, MARK_VIEWBOX } from '@/lib/brandMark';

// The RawSignal mark (ring with a pulse). Blue on light pages, a lighter blue on dark pages: colour comes from --logo-mark in globals.css.
export default function LogoMark({ size = 32, className = '' }: { size?: number; bg?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox={MARK_VIEWBOX} role="img" aria-label="RawSignal" className={className}>
      <path d={MARK_PATH} fillRule="evenodd" style={{ fill: 'var(--logo-mark, #0038fa)' }} />
    </svg>
  );
}
