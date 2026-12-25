// The RawSignal mark: a ring with a pulse. Colour follows the theme (--logo-blue is set in globals.css).
export default function LogoMark({ size = 32, className = '' }: { size?: number; bg?: boolean; className?: string }) {
  return (
    <img src="/logo-mark.svg" width={size} height={size} alt="RawSignal" className={className} />
  );
}
