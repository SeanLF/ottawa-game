import { sounds } from "../games/sounds.ts";
import type { Air } from "../player/leaps.ts";
import { recorded } from "./recorded.ts";

const GROUNDS = ["stone", "asphalt", "inside", "wood", "gravel", "grass", "snow", "earth"] as const;
export type Ground = (typeof GROUNDS)[number];
/** What lies under his feet. `on` comes from the pictures of the ground, see paving.ts; null while they are still on their way. */
export interface Under {
  room: boolean;
  ice: boolean;
  deck: boolean;
  roof: boolean;
  on: "road" | "slab" | "way" | "water" | "bare" | null;
  snow: number;
  dream: boolean;
  past: boolean;
}
const LIES = 0.35;
/** Null is water: there he has no steps. In the 1890s the streets are of earth and the sidewalks of planks; the roads of today are cleared of snow, all others are not. */
export const groundOf = ({ room, ice, deck, roof, on, snow, dream, past }: Under): Ground | null => {
  if (room) return "inside";
  if (ice) return "snow";
  const white = snow >= LIES,
    road = deck ? "road" : on;
  if (roof) return white ? "snow" : "stone";
  if (deck && (dream || past)) return white ? "snow" : "wood";
  if (road === "water") return null;
  if (white && road !== null && (road !== "road" || past || dream)) return "snow";
  if (past) return road === "road" ? "earth" : road === "slab" ? "wood" : "grass";
  return { road: "asphalt", slab: "stone", way: "gravel", bare: "grass", none: "stone" }[road ?? "none"] as Ground;
};
/** Where in its row of pictures a foot comes down, as a share of the row; measured in the bones of me-4.bones. */
const DOWN: Record<string, readonly number[]> = {
  walk: [0.04, 0.54],
  run: [0.17, 0.67],
  swift: [0.21, 0.71],
  sprint: [0.21, 0.71],
  left: [0.93, 0.48],
  right: [0.93, 0.42],
  crouch: [0.98, 0.56],
  crawl: [0.3, 0.8],
};
/** Which foot has come down between two pictures: 0, 1, or null. He may also walk backwards. */
export const trod = (act: string, was: number, now: number): number | null => {
  const went = ((now - was + 1.5) % 1) - 0.5,
    at = (DOWN[act] ?? []).findIndex((d) => {
      const ahead = went > 0 ? (d - was + 1) % 1 : (was - d + 1) % 1;
      return went !== 0 && ahead > 0 && ahead <= Math.abs(went);
    });
  return at < 0 ? null : at;
};
/** The ear gets used to an even walk: after so many steps they are only this loud. A stand, a jump or another ground wakes it again. */
const USED = { after: 6, to: 0.4, rests: 5 } as const;
const SOON = 0.17,
  SIDE = 0.14,
  SLOW = 0.45,
  RUNS = 5,
  HARD = 9,
  SOFT = 1.6,
  BOTH = 0.035;
/** How loud a step is at that speed in m/s, 1 at a run. */
export const weight = (speed: number): number => SLOW + (1 - SLOW) * Math.min(1, speed / RUNS) ** 1.5;
export const used = (even: number): number => 1 - (1 - USED.to) * Math.min(1, even / USED.after);
/** His own feet: a step whenever one comes down in the picture, a push when he jumps and both feet when he lands. */
export const steps = (under: () => Under) => {
  const real = recorded(sounds()),
    asked = new Set<Ground>();
  let was: { act: string; at: number } | null = null,
    air: Air | null = null,
    last = 0,
    clock = 0,
    even = 0,
    on: Ground | null = null;
  const say = (ground: Ground, much: number, side: number, rate = 1, after = 0): void =>
    real.say(`step ${ground}`, { left: side * SIDE, far: 0 }, { much, rate, after });
  real.wants("cloth", "thump");
  return (
    dt: number,
    act: string,
    at: number,
    p: { air: Air | null; speed: number },
    /** What is left of it when he takes care. */ soft = 1,
  ): void => {
    clock += dt;
    const before = was,
      fell = air,
      foot = before && before.act === act && !p.air && !fell ? trod(act, before.at, at) : null,
      jumps = p.air?.jumped && !fell,
      sank = fell && !p.air ? -fell.up : 0,
      slides = act === "slide" && before?.act !== "slide";
    was = { act, at };
    air = p.air;
    if (foot === null && !jumps && !slides && sank < SOFT) return;
    const ground = groundOf(under());
    if (!ground) return;
    if (!asked.has(ground)) {
      asked.add(ground);
      real.wants(`step ${ground}`);
    }
    if (slides) {
      say(ground, 1, 0, 0.7);
      say(ground, 0.7, 0, 0.6, 0.12);
      real.say("cloth", undefined, { after: 0.05 });
      last = clock;
      return;
    }
    if (jumps) {
      say(ground, 0.9, 0, 1.08);
      real.say("cloth", undefined, { after: 0.03 });
      last = clock;
      return;
    }
    if (sank >= SOFT) {
      const hard = Math.min(1, sank / HARD);
      say(ground, 0.6 + hard, 1, 0.92);
      say(ground, 0.5 + hard, -1, 0.88, BOTH);
      if (hard > 0.4) real.say("thump", undefined, { much: hard ** 3 });
      if (hard > 0.5) real.say("cloth", undefined, { much: hard, after: 0.02 });
      last = clock;
      return;
    }
    if (clock - last < SOON) return;
    even = clock - last > USED.rests || ground !== on ? 0 : even + 1;
    on = ground;
    last = clock;
    if (act === "crawl") {
      real.say("cloth", { left: foot ? SIDE : -SIDE, far: 0 }, { much: 0.6, rate: 0.85 });
      say(ground, 0.12, foot ? 1 : -1, 0.6);
      return;
    }
    say(ground, weight(p.speed) * used(even) * soft, foot ? 1 : -1);
  };
};
/** Set once the city stands; until then he walks without a sound. */
export const feet: { now: ReturnType<typeof steps> | null } = { now: null };
