import { sounds } from "../games/sounds.ts";
import { worn } from "./mix.ts";
import { type Heard, recorded } from "./recorded.ts";

/** Whatever rolls: a car, a bus, a train, a tram or a cart. `door` is how far its doors stand open, 0 to 1, where they are heard. */
export interface Rolls {
  x: number;
  y: number;
  v: number;
  dx: number;
  dy: number;
  fleet?: string;
  tall?: number;
  team?: unknown;
  id?: string;
  door?: number;
}
export interface Him {
  x: number;
  y: number;
  look: number;
  past: boolean;
  dream: boolean /** Depth of snow from 0 to 1. */;
  snow: number /** The bike he rides and whether he pedals. */;
  bike: { speed: number; pedals: boolean } | null /** The cart he drives. */;
  cart: Rolls | null;
  paved: (x: number, y: number) => boolean;
}
const SORTS = ["car", "heavy", "train", "tram", "cart", "bike"] as const;
export type Sort = (typeof SORTS)[number];
const TALL = 2.7;
/** By what it is told apart: in the 1890s whatever comes without a fleet runs on rails. A door below 0 marks a part of a bus that has its voice already. */
export const sortOf = (r: Rolls, past: boolean): Sort | null => {
  if (r.fleet === "bikes") return "bike";
  if (r.door !== undefined && r.door < 0) return null;
  if (r.team && r.fleet) return "cart";
  if (past) return r.fleet ? null : "tram";
  if (r.id?.startsWith("rail")) return "train";
  return r.fleet === undefined || r.fleet === "buses" || r.fleet === "ploughs" || (r.tall ?? 0) > TALL
    ? "heavy"
    : r.fleet === "cars"
      ? "car"
      : null;
};
/** How many of a sort he hears at once, from how far, and how near two places have to be to be the same vehicle, in metres. Together with his own feet and the crowd they stay below the sixteen voices of voices.ts. */
const MOST: Record<Sort, readonly [many: number, far: number, same: number]> = {
  car: [3, 45, 7],
  heavy: [1, 55, 9],
  train: [1, 80, 45],
  tram: [1, 70, 14],
  cart: [2, 34, 6],
  bike: [1, 9, 4],
};
const BEAT = 0.1,
  SOUND = 340,
  STILL = 0.4,
  TURNS = 0.3,
  AGAIN = 4,
  OUT = 0.03,
  STARTS = 0.35,
  SNOW = 0.35,
  NEAR = 14,
  FAST = 14;
/** The nearest ones, the nearest first. */
export const nearest = <T extends { x: number; y: number }>(
  all: readonly T[],
  x: number,
  y: number,
  many: number,
  far: number,
): T[] => {
  const got: { r: T; d: number }[] = [];
  for (const r of all) {
    if (Math.abs(r.x - x) > far || Math.abs(r.y - y) > far) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < far) got.push({ r, d });
  }
  return got
    .sort((a, b) => a.d - b.d)
    .slice(0, many)
    .map(({ r }) => r);
};
/** How much higher it sounds while it comes nearer, and lower when it goes. */
export const doppler = (
  { x, y, v, dx, dy }: Pick<Rolls, "x" | "y" | "v" | "dx" | "dy">,
  to: { x: number; y: number },
): number => {
  const ax = to.x - x,
    ay = to.y - y,
    far = Math.hypot(ax, ay);
  return far < 1 ? 1 : 1 + (((dx * ax + dy * ay) / far) * v) / SOUND;
};
/** The notes of the train before its doors close: up a fourth, then down to the third. Made for this city. */
const CHIME = [0, 5, 4],
  STEP = 0.24;

/** The wheels, engines and doors of the street round him. */
export const street = () => {
  const real = recorded(sounds()),
    { runs, say, wants } = real,
    half = (n: number): number => 2 ** (n / 12);
  type Run = ReturnType<typeof runs>;
  interface Slot {
    is: Sort;
    x: number;
    y: number;
    taken: boolean;
    sings: Map<Heard, Run>;
    door: number;
    v: number;
    face: number;
    cried: number;
    fresh: boolean;
  }
  const slots = SORTS.flatMap((is) =>
    Array.from(
      { length: MOST[is][0] },
      (): Slot => ({
        is,
        x: 1e9,
        y: 0,
        taken: false,
        sings: new Map(),
        door: 0,
        v: 0,
        face: 0,
        cried: -9,
        fresh: true,
      }),
    ),
  );
  let since = 0,
    t = 0,
    coasts = 0,
    wheel: Run | null = null,
    box: Slot | null = null;
  const sing = (s: Slot, event: Heard, much: number, way: { left: number; far: number }, rate = 1): void => {
    let run = s.sings.get(event);
    if (!run) {
      if (much <= 0) return;
      run = runs(event);
      s.sings.set(event, run);
    }
    run(much, way, rate);
  };
  const hush = (s: Slot): void => {
    for (const run of s.sings.values()) run(0);
    s.x = 1e9;
    s.fresh = true;
  };
  const sound = (s: Slot, r: Rolls, him: Him, dt: number): void => {
    const far = Math.hypot(r.x - him.x, r.y - him.y),
      way = { left: far < 0.5 ? 0 : Math.sin(Math.atan2(r.y - him.y, r.x - him.x) - him.look), far },
      v = Math.abs(r.v),
      bends = doppler({ ...r, v }, him),
      pace = Math.min(1, v / FAST);
    if (s.is === "car") {
      sing(s, "car by", v < STILL ? 0 : 0.25 + 0.75 * pace, way, (0.82 + 0.3 * pace) * bends);
      sing(s, "motor idle", !him.dream && far < NEAR && v < 6 ? 0.6 : 0, way, 1 + v * 0.09);
    } else if (s.is === "heavy") {
      sing(s, "heavy idle", v < 1.5 ? 0.6 : 0, way, 1);
      sing(s, "heavy run", v < 1 ? 0 : 0.45 + 0.4 * pace, way, (1.05 + pace) * bends);
    } else if (s.is === "train")
      sing(s, "tram new", v < STILL ? 0 : 0.35 + 0.65 * pace, way, (0.75 + 0.4 * pace) * bends);
    else if (s.is === "tram") {
      sing(
        s,
        "tram old",
        v < STILL ? 0 : 0.35 + 0.65 * Math.min(1, v / 6),
        way,
        (0.78 + 0.05 * Math.min(6, v)) * bends,
      );
      const turn = Math.abs(Math.sin(Math.atan2(r.dy, r.dx) - s.face)) / dt;
      if (!s.fresh && v > 1.2 && turn > TURNS && turn < 3 && t - s.cried > AGAIN) {
        s.cried = t;
        say("rail squeal", way);
      }
    } else if (s.is === "cart") {
      const on = him.snow > SNOW ? "sleigh" : him.paved(r.x, r.y) ? "cart stone" : "cart earth";
      for (const event of ["sleigh", "cart stone", "cart earth"] as const)
        sing(
          s,
          event,
          event === on && v > STILL ? 0.4 + 0.6 * Math.min(1, v / 5) : 0,
          way,
          0.82 + 0.05 * Math.min(6, v),
        );
      if (!s.fresh && s.v < STILL && v >= STILL && Math.random() < STARTS) say("whip", way);
    } else sing(s, "freewheel", v > 2 ? 0.25 : 0, way, 0.6 + 0.08 * Math.min(9, v));
    if (r.door !== undefined) {
      if (!s.fresh && r.door > OUT && s.door <= OUT) say("bus opens", way);
      if (!s.fresh && r.door < 1 - OUT && s.door >= 1 - OUT) {
        if (s.is === "train")
          CHIME.forEach((n, k) => {
            say("train chime", way, { rate: half(n), after: k * STEP });
          });
        say("bus closes", way, { after: s.is === "train" ? CHIME.length * STEP : 0 });
      }
      s.door = r.door;
    }
    Object.assign(s, { x: r.x, y: r.y, v, face: Math.atan2(r.dy, r.dx), fresh: false });
  };
  wants("bus opens", "bus closes");
  return (dt: number, all: readonly (readonly Rolls[])[], him: Him): void => {
    t += dt;
    since += dt;
    if (since < BEAT) return;
    const by: Record<Sort, Rolls[]> = { car: [], heavy: [], train: [], tram: [], cart: [], bike: [] };
    for (const some of all)
      for (const r of some) {
        if (Math.abs(r.x - him.x) > 80 || Math.abs(r.y - him.y) > 80) continue;
        const is = sortOf(r, him.past);
        if (is) by[is].push(r);
      }
    for (const s of slots) s.taken = false;
    for (const is of SORTS) {
      const own = slots.filter((s) => s.is === is),
        late: Rolls[] = [],
        [many, far, near] = MOST[is];
      /** Buses and trains are made anew in each picture, so a voice stays with whatever is where its vehicle was. */
      for (const r of nearest(by[is], him.x, him.y, many, far)) {
        const same = own.find((s) => !s.taken && Math.hypot(s.x - r.x, s.y - r.y) < near + Math.abs(r.v) * since);
        if (same) {
          same.taken = true;
          sound(same, r, him, since);
        } else late.push(r);
      }
      for (const r of late) {
        const free = own.find((s) => !s.taken);
        if (free) {
          hush(free);
          free.taken = true;
          sound(free, r, him, since);
        }
      }
    }
    for (const s of slots) if (!s.taken && s.x < 1e8) hush(s);
    const rolls = him.bike && him.bike.speed > 1.5 && !him.bike.pedals;
    /** It takes some pedalling before the click of the wheel is news again. */
    coasts = rolls ? coasts + since : Math.max(0, coasts - since * 0.4);
    if (him.bike && rolls) {
      wheel ??= runs("freewheel");
      wheel(0.45 * worn(coasts), undefined, 0.6 + 0.08 * Math.min(9, him.bike.speed));
    } else wheel?.(0);
    if (him.cart) {
      box ??= { is: "cart", x: 0, y: 0, taken: true, sings: new Map(), door: 0, v: 0, face: 0, cried: -9, fresh: true };
      sound(box, him.cart, him, since);
    } else if (box) {
      hush(box);
      box = null;
    }
    since = 0;
  };
};
