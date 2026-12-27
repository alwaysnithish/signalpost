'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type RState = { counts: Record<string, number>; mine: string | null; saved: boolean; signedIn: boolean };
type Ctx = { map: Record<string, RState>; set: (id: string, s: RState) => void; load: (ids: string[]) => void };
const C = createContext<Ctx | null>(null);
export const useReactionState = () => useContext(C);

// Loads the reaction state for every post on the screen in ONE request (not one per post), and again for posts added by "Load more".
export default function ReactionProvider({ ids, children }: { ids: string[]; children: ReactNode }) {
  const [map, setMap] = useState<Record<string, RState>>({});
  const asked = useRef(new Set<string>());
  const load = useCallback((want: string[]) => {
    const fresh = want.filter((i) => !asked.current.has(i));
    if (!fresh.length) return;
    fresh.forEach((i) => asked.current.add(i));
    fetch('/api/react/batch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: fresh }) })
      .then((r) => r.json()).then((j) => setMap((m) => ({ ...m, ...j.states }))).catch(() => fresh.forEach((i) => asked.current.delete(i)));
  }, []);
  useEffect(() => { load(ids); }, [ids, load]);
  const set = useCallback((id: string, s: RState) => setMap((m) => ({ ...m, [id]: s })), []);
  return <C.Provider value={{ map, set, load }}>{children}</C.Provider>;
}
