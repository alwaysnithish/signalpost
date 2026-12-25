'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
// @ts-ignore react-dom ships no types in this project
import { createPortal } from 'react-dom';

// A menu that is drawn on top of EVERYTHING (outside the post it belongs to), so no later post can cover it.
// On a wide screen it floats next to its button; on a phone it becomes a bottom sheet.
export default function FloatingLayer({ anchor, open, onClose, children, label, align = 'end', sheet = true }: {
  anchor: RefObject<HTMLElement>; open: boolean; onClose: () => void; children: ReactNode; label: string; align?: 'start' | 'end'; sheet?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [phone, setPhone] = useState(false);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const isPhone = sheet && window.matchMedia('(max-width: 640px)').matches;
    setPhone(isPhone);
    const a = anchor.current?.getBoundingClientRect(), b = box.current?.getBoundingClientRect();
    if (isPhone || !a || !b) { setPos({ top: 0, left: 0 }); return; }
    const gap = 6;
    const below = a.bottom + gap + b.height <= window.innerHeight - 8;
    const top = below ? a.bottom + gap : Math.max(8, a.top - gap - b.height);
    const left = Math.min(Math.max(8, align === 'end' ? a.right - b.width : a.left), window.innerWidth - b.width - 8);
    setPos({ top, left });
  }, [open, anchor, align, sheet]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.current?.contains(t)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const close = () => onClose();
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', close, { passive: true, capture: true });
    window.addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open, onClose, anchor]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <>
      {phone && <div className="layer-dim" onClick={onClose} aria-hidden="true" />}
      <div ref={box} role="menu" aria-label={label} className={phone ? 'layer layer-sheet' : 'layer'} style={phone ? undefined : { top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}>
        {children}
      </div>
    </>, document.body);
}
