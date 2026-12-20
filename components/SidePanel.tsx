'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

const EVT = 'sp:drawer';
type Side = 'left' | 'right';

export function DrawerButton({ side, label, children, className = '' }: { side: Side; label: string; children: ReactNode; className?: string }) {
  // Left menu hides at lg and up, right panel hides at xl and up (that is when they become static columns).
  const hide = side === 'left' ? 'lg:hidden' : 'xl:hidden';
  return (
    <button type="button" aria-label={label} onClick={() => window.dispatchEvent(new CustomEvent(EVT, { detail: side }))}
      className={`grid h-10 w-10 place-items-center rounded-md hover:bg-[var(--soft)] ${hide} ${className}`}>{children}</button>
  );
}

// The panel is rendered once by the server. From the breakpoint up it is a sticky column; below it, a slide-in drawer.
export function SidePanel({ side, children }: { side: Side; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const on = (e: Event) => setOpen((o) => ((e as CustomEvent).detail === side ? !o : false));
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener(EVT, on); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener('keydown', esc); };
  }, [side]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  const col = side === 'left'
    ? 'left-0 border-r lg:visible lg:sticky lg:inset-y-auto lg:top-[var(--hdr)] lg:z-auto lg:h-[calc(100dvh-var(--hdr))] lg:w-[272px] lg:shrink-0 lg:translate-x-0 lg:overflow-y-auto lg:bg-[var(--card)] lg:p-3'
    : 'right-0 border-l xl:visible xl:sticky xl:inset-y-auto xl:top-[var(--hdr)] xl:z-auto xl:h-[calc(100dvh-var(--hdr))] xl:w-[348px] xl:shrink-0 xl:translate-x-0 xl:overflow-y-auto xl:bg-[var(--card)] xl:p-3';
  const shut = side === 'left' ? '-translate-x-full' : 'translate-x-full';
  return (
    <>
      {open && <button type="button" aria-label="Close" onClick={() => setOpen(false)} className={`fixed inset-0 z-30 bg-black/40 ${side === 'left' ? 'lg:hidden' : 'xl:hidden'}`} />}
      <aside aria-label={side === 'left' ? 'Menu' : 'Today'} className={`fixed inset-y-0 z-40 w-[86vw] max-w-[340px] overflow-y-auto border-[var(--line)] bg-[var(--card)] p-3 transition-transform duration-200 ${open ? 'translate-x-0' : `${shut} invisible`} ${col}`} style={{ scrollbarWidth: 'none' }}>
        {children}
      </aside>
    </>
  );
}
