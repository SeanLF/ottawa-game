import { type ArmId, blades, isBlade } from "../../melee/blades.ts";
import { club } from "../../melee/club";
import { GUNS, guns } from "./guns.ts";
import type { Body, Part, Blow, Triple } from "./gun.ts";
import type { noise } from "./noise.ts";
import type { View } from "..";
import { barOn } from "../../player/arms.ts";
import { world } from "../../core/world";
import { shooter, type Town } from "./shooter";

interface Range<T> {
  view: View;
  sounds: ReturnType<typeof noise>;
  hit: (body: T, part: Part, blow: Blow) => void;
  others?: () => readonly T[];
  past?: (from: Triple, way: Triple, reach: number) => void;
  town?: Town /** Whoever loses blood when a shot meets them; nobody in a game. */;
  bleeds?: (body: T) => boolean /** How many magazines he carries for each gun; without it there is no end. */;
  spare?: number /** Against a horde: every gun with its `wild` numbers. */;
  wild?: boolean;
}
/** Every weapon he can hold. One is loaded when he first takes it, keeps its rounds when he puts it away, and only one is up at a time. */
export const rack = <T extends Body>({ view, sounds, hit, others, past, town, bleeds, spare, wild }: Range<T>) => {
  const all = new Map<ArmId, Awaited<ReturnType<typeof shooter<T>>> | Awaited<ReturnType<typeof club<T>>> | null>();
  let id: ArmId = "pistol",
    stowed = false;
  const fetch = (which: ArmId): void => {
    if (all.has(which)) return;
    all.set(which, null);
    (isBlade(which)
      ? club<T>(view, { ...blades[which], id: which }, sounds, hit, others, town, bleeds)
      : shooter<T>(
          view,
          { ...guns[which], ...(wild && guns[which].wild), wild: wild ? guns[which].wild : undefined, id: which },
          sounds,
          hit,
          others,
          past,
          town,
          bleeds,
          spare,
        )
    ).then(
      (made) => {
        if (stowed) made.stow();
        else all.set(which, made);
      },
      (e: unknown) => {
        all.delete(which);
        console.warn(`no ${which}`, String(e));
      },
    );
  };
  return {
    fetch,
    calm: (): number => all.get(id)?.calm() ?? 1,
    state: () => {
      const s = all.get(id)?.state();
      return s
        ? { ...s, id, says: isBlade(id) ? blades[id].says : guns[id].says, scope: !isBlade(id) && guns[id].scope }
        : null;
    },
    step: (dt: number, on: boolean, targets: readonly T[], which: ArmId): { bang: boolean } => {
      if (on) fetch(which);
      id = which;
      const may = on && barOn(world.get().ride, which) === null;
      let busy = false;
      for (const [k, s] of all)
        if (k !== id && s) {
          s.step(dt, false, []);
          busy ||= "out" in s && s.out() > 0;
        }
      return all.get(id)?.step(dt, may && !busy, targets) ?? { bang: false };
    },
    /** Whether he has a gun that can be filled, and filling them all: a box fits every gun. One he never took is full anyway. */
    takes: (): boolean => [...all.values()].some((s) => s && "gives" in s),
    gives: (): void => {
      for (const s of all.values()) if (s && "gives" in s && typeof s.gives === "function") s.gives();
    },
    /** What is left for every gun, in it and on him, beside what one magazine holds; nothing where nobody counts. */
    left: (): Record<string, [left: number, magazine: number]> =>
      spare === undefined
        ? {}
        : Object.fromEntries(
            GUNS.filter((k) => !guns[k].endless).map((k) => {
              const s = all.get(k),
                now = s && s.state(),
                full = guns[k].rounds;
              return [
                k,
                [
                  now && "spare" in now && now.spare !== undefined ? (now.rounds ?? 0) + now.spare : full * (1 + spare),
                  full,
                ],
              ];
            }),
          ),
    stow: (): void => {
      stowed = true;
      for (const s of all.values()) s?.stow();
      all.clear();
    },
  };
};
export type Rack<T extends Body> = ReturnType<typeof rack<T>>;
