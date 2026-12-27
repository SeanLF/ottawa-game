import { me, uni } from "../core/core";
import type { Folk, Order, Person } from "../people/folk";
import { type Watches, watches } from "./rules.ts";

const LESSON = "cheers-1",
  FACES = 0.02,
  /** Whoever has a cane, a bag or a telephone in his hands only looks. */ FREE = new Set([
    "walk",
    "stand",
    "talk",
    "hear",
  ]);
let seen: { t: number; x: number; y: number; good: boolean; many: number; salt: number; claps: number } | null = null,
  taught: Folk | null = null,
  knows = false,
  crowd: () => Folk | null = () => null;
const all = new WeakMap<Person, { salt: number; does: Watches | null }>();
/** Whoever stands close by looks at him when he lands a trick or falls, and one or two clap. */
export const watchers = {
  begin: (from: () => Folk | null): void => {
    crowd = from;
  },
  sees: (good: boolean, many: number): void => {
    const now = crowd();
    if (now && now !== taught) {
      taught = now;
      knows = false;
      now
        .learn(LESSON)
        .then(() => {
          knows = true;
        })
        .catch((e: unknown) => {
          taught = null;
          console.warn("nobody claps", String(e));
        });
    }
    seen = { t: uni.uT.value, x: me.x, y: me.y, good, many, salt: (seen?.salt ?? 0) + 1, claps: 0 };
  },
  of: (p: Person): Order | null => {
    const t = uni.uT.value;
    if (!seen || t - seen.t > 6) return null;
    let mine = all.get(p);
    if (mine?.salt !== seen.salt) {
      const does = watches(p.own, seen.salt, Math.hypot(p.x - seen.x, p.y - seen.y), seen);
      const free = FREE.has(taught?.parts.get(p)?.shown ?? "");
      if (does?.claps && free) seen.claps += 1;
      mine = { salt: seen.salt, does: does && { ...does, claps: does.claps && free } };
      all.set(p, mine);
    }
    const { does } = mine;
    if (!does || t < seen.t + does.after || t > seen.t + does.after + does.lasts) return null;
    return { act: does.claps && knows ? "claps" : "stand", pace: FACES, to: [me.x - p.x, me.y - p.y] };
  },
};
