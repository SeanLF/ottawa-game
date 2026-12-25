import { type GunId, guns } from "./guns.ts";
import type { Body, Part, Blow, Triple } from "./gun.ts";
import type { noise } from "./noise.ts";
import type { View } from "..";
import { shooter, type Town } from "./shooter";

interface Range<T> { view: View; sounds: ReturnType<typeof noise>; hit: (body: T, part: Part, blow: Blow) => void; others?: () => readonly T[]; past?: (from: Triple, way: Triple, reach: number) => void; town?: Town; /** Whoever loses blood when a shot meets them; nobody in a game. */ bleeds?: (body: T) => boolean }
/** Every weapon he can hold. One is loaded when he first takes it, keeps its rounds when he puts it away, and only one is up at a time. */
export const rack = <T extends Body>({ view, sounds, hit, others, past, town, bleeds }: Range<T>) => {
  const all = new Map<GunId, Awaited<ReturnType<typeof shooter<T>>> | null>();
  let id: GunId = "pistol", stowed = false;
  const fetch = (which: GunId): void => {
    if (all.has(which)) return;
    all.set(which, null);
    shooter<T>(view, { ...guns[which], id: which }, sounds, hit, others, past, town, bleeds).then((made) => { if (stowed) made.stow(); else all.set(which, made); }, (e: unknown) => { all.delete(which); console.warn(`no ${which}`, String(e)); });
  };
  return {
    fetch,
    calm: (): number => all.get(id)?.calm() ?? 1,
    state: () => { const s = all.get(id)?.state(); return s ? { ...s, id, says: guns[id].says, scope: guns[id].scope } : null; },
    step: (dt: number, on: boolean, targets: readonly T[], which: GunId): { bang: boolean } => {
      if (on) fetch(which);
      id = which;
      for (const [k, s] of all) if (k !== id) s?.step(dt, false, []);
      return all.get(id)?.step(dt, on, targets) ?? { bang: false };
    },
    stow: (): void => { stowed = true; for (const s of all.values()) s?.stow(); all.clear(); },
  };
};
export type Rack<T extends Body> = ReturnType<typeof rack<T>>;
