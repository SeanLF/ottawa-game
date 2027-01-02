import { world } from "../../../base/core/world-settings.ts";
import { type ArmId, blades, isBlade } from "../../melee/blades.ts";
import { club } from "../../melee/club-swings.ts";
import { barOn } from "../../player/arms.ts";
import type { View } from "..";
import type { Blow, Body, Part, Triple } from "./gun-state.ts";
import { GUNS, guns } from "./guns.ts";
import type { noise } from "./melee-sounds.ts";
import { shooter, type Town } from "./shooter.ts";

interface Range<T> {
  view: View;
  sounds: ReturnType<typeof noise>;
  hit: (body: T, part: Part, blow: Blow) => void;
  others?: () => readonly T[];
  past?: (from: Triple, way: Triple, reach: number, soft: boolean) => void;
  town?: Town;
  bleeds?: (body: T) => boolean;
  spare?: number;
  wild?: boolean;
}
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
    takes: (): boolean => [...all.values()].some((s) => s && "gives" in s),
    gives: (): void => {
      for (const s of all.values()) if (s && "gives" in s && typeof s.gives === "function") s.gives();
    },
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
