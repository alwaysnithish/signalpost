'use client';
// A submit button that asks "are you sure?" first. Used for deleting things that cannot be undone.
export default function ConfirmButton({ children, message, className = '' }: { children: React.ReactNode; message: string; className?: string }) {
  return <button className={className} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>{children}</button>;
}
