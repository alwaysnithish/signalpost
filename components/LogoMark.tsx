// The RawSignal mark: a pulse line with one red spike, on dark navy in the light theme and on a light tile in the dark theme (set by --logo-bg / --logo-fg). Traced from the brand artwork; inline SVG so it stays sharp at any size.
export const LOGO_WHITE = "M124.3 61.2 L109.2 127.5 L110.2 154.5 L125.0 90.2 L130.2 103.3 L166.5 103.2 L166.2 95.8 L135.5 95.7Z M97.8 46.7 L86.0 106.7 L84.8 106.2 L77.7 74.8 L64.5 95.8 L33.2 96.3 L33.5 103.5 L69.7 103.3 L74.8 96.0 L85.5 139.5 L86.7 138.3 L99.7 69.7Z";
export const LOGO_RED = "M100.8 29.5 L98.0 45.5 L101.8 89.3 L106.2 165.3 L107.3 169.3 L110.0 156.3Z";
export default function LogoMark({ size = 32, bg = true, className = '' }: { size?: number; bg?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="RawSignal" className={className}>
      {bg && <rect width="200" height="200" rx="44" style={{ fill: 'var(--logo-bg, #0b1e2d)' }} />}
      <path d={LOGO_WHITE} style={{ fill: 'var(--logo-fg, #ffffff)' }} />
      <path d={LOGO_RED} fill="#e5533d" />
    </svg>
  );
}
