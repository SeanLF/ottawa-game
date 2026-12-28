import { MathUtils } from "three/src/math/MathUtils.js";
import table from "./tricks.json" with { type: "json" };

export interface Trick {
  id: string;
  says: string;
  how?: string;
  rides: string[];
  starts: "ground" | "air";
  way: number[] | null;
  both?: boolean;
  alone?: number;
  speed: number[];
  seconds: number;
  points: number;
  quiet?: boolean;
  up?: number;
  take?: string;
  deck?: { roll?: number; yaw?: number; drops?: number };
  spins?: number;
  rocks?: number;
  tucks?: number;
  grabs?: { takes: number; lets: number };
  holds?: {
    pitch: number;
    rises: number;
    sinks: number;
    over: number;
    front?: boolean;
    brakes?: number;
  };
  throws?: number[];
}
export interface Doing {
  row: Trick;
  t: number;
  side: 1 | -1;
  pitch: number;
  let: number | null;
}
export interface Now {
  ride: string;
  speed: number;
  air: boolean;
  hop: boolean;
  way: readonly [aside: number, along: number];
}
export interface Turned {
  id: string;
  pitch: number;
  roll: number;
  yaw: number;
  spin: number;
  rocks: number;
  drops: number;
  tucks: number;
  reach: number;
  take: { name: string; t: number; seconds: number } | null;
}
export const tricks = table.rows as readonly Trick[];
export const { bill, stops } = table;
const { way: PUSHED, late, caught, tells } = table,
  HALF = Math.PI / 180,
  axles = table.axle as Partial<Record<string, number[]>>;
const pushes = ([x, y]: Now["way"]): boolean => Math.hypot(x, y) > PUSHED;
const along = (row: Trick, way: Now["way"]): boolean => {
  if (!row.way || !pushes(way)) return false;
  const [x, y] = way,
    dot = (x * row.way[0] + y * row.way[1]) / Math.hypot(x, y);
  return (row.both ? Math.abs(dot) : dot) > 0.8;
};
const fits = (row: Trick, { way, speed }: Now): boolean =>
  along(row, way) || (!pushes(way) && (row.way === null || speed <= (row.alone ?? -1)));
export const doable = (ride: string): readonly Trick[] => tricks.filter((r) => r.rides.includes(ride));
export const begins = (now: Now, since: number, rows = tricks): Trick | null =>
  rows.find(
    (r) =>
      r.rides.includes(now.ride) &&
      now.speed >= r.speed[0] &&
      now.speed <= r.speed[1] &&
      (r.starts === "air" ? now.air && since < late : !now.air && now.hop) &&
      fits(r, now),
  ) ?? null;
export const begun = (row: Trick, way: Now["way"] = [1, 0]): Doing => ({
  row,
  t: 0,
  side: row.both && way[0] < 0 ? -1 : 1,
  pitch: 0,
  let: null,
});
export const turnsInto = (d: Doing, now: Now, since: number): Trick | null => {
  const next = d.row.way === null && d.row.starts === "air" && pushes(now.way) ? begins(now, since) : null;
  return next && next !== d.row ? next : null;
};
export const goes = (d: Doing, now: Now, dt: number): { doing: Doing; end: "landed" | "missed" | null } => {
  const { row } = d,
    t = d.t + dt;
  if (row.holds) {
    const { pitch, rises, sinks, over } = row.holds,
      gone = d.let ?? ((now.hop || t < tells) && now.speed >= row.speed[0] ? null : t),
      tires = MathUtils.smoothstep((t - row.seconds * 0.7) / (row.seconds * 0.3), 0, 1);
    const up =
      gone === null
        ? MathUtils.smoothstep(t / rises, 0, 1) * pitch +
          tires * (over - pitch) +
          Math.sin(t * 5.3) * 1.6 * MathUtils.smoothstep(t / rises, 0, 1)
        : Math.max(0, d.pitch - (pitch / sinks) * dt);
    return {
      doing: { ...d, t, pitch: up, let: gone },
      end: gone === null ? (up >= over - 0.5 ? "missed" : null) : up <= 0 ? "landed" : null,
    };
  }
  const lands = row.starts === "air" && !now.air && t > dt;
  if (row.grabs) {
    const gone = d.let ?? (along(row, now.way) || t < row.grabs.takes ? null : t),
      free = gone !== null && t - gone >= row.grabs.lets;
    return {
      doing: { ...d, t, let: gone },
      end: free ? "landed" : lands ? (gone === null ? "missed" : "landed") : null,
    };
  }
  const left = 1 - t / row.seconds;
  if (lands) return { doing: { ...d, t }, end: left > caught && row.way !== null ? "missed" : "landed" };
  return { doing: { ...d, t }, end: left <= 0 ? "landed" : null };
};
export const turned = ({ row, t, side, pitch, let: gone }: Doing): Turned => {
  const k = Math.min(1, t / row.seconds),
    round = MathUtils.smoothstep(k, 0, 1) * side,
    held = row.grabs
      ? MathUtils.smoothstep(t / row.grabs.takes, 0, 1) *
        (gone === null ? 1 : 1 - MathUtils.smoothstep((t - gone) / row.grabs.lets, 0, 1))
      : 0,
    hump = row.grabs ? held : Math.sin(Math.PI * k) ** 0.7;
  return {
    id: row.id,
    pitch: pitch * (row.holds?.front ? -HALF : HALF),
    roll: (row.deck?.roll ?? 0) * round * HALF,
    yaw: -(row.deck?.yaw ?? 0) * round * HALF,
    spin: -(row.spins ?? 0) * round * HALF,
    rocks: (row.rocks ?? 0) * Math.sin(Math.PI * 2 * k) * (k < 0.5 ? 1 : 0.6) * HALF,
    drops: (row.deck?.drops ?? 0) * hump,
    tucks: (row.tucks ?? 0) * hump,
    reach: held,
    take: row.take ? { name: row.take, t, seconds: row.seconds } : null,
  };
};
export const tipped = (ride: string, pitch: number): { ahead: number; up: number } => {
  const [back, high, front] = axles[ride] ?? [0.5, 0.35, 0.5],
    x = pitch < 0 ? front : -back,
    c = Math.cos(pitch),
    s = Math.sin(pitch);
  return { ahead: x - x * c + high * s, up: high - x * s - high * c };
};
export const thrownBy = (row: Trick): readonly [keeps: number, up: number] =>
  (row.throws ?? table.throws) as [number, number];

export interface Combo {
  ids: readonly string[];
  t: number;
}
const { within, again, most, praise } = table.combo;
export const worth = (row: Trick, t: number): number => (!row.holds ? 1 : t < 0.7 ? 0 : Math.min(3, t / 1.5));
export const strung = (was: Combo | null, row: Trick, t: number, much = 1): { combo: Combo; pays: number } => {
  const before = was && t - was.t < within ? was.ids : [],
    times = Math.min(most, new Set([...before, row.id]).size);
  return {
    combo: { ids: [...before, row.id], t },
    pays: Math.round(row.points * much * (before.includes(row.id) ? again : times)),
  };
};
export const lineOf = ({ ids }: Combo, pays: number): string | null => {
  const names = ids.map((id) => tricks.find((r) => r.id === id)),
    last = names.at(-1);
  if (!last || (last.quiet && ids.length < 2)) return null;
  const word = (praise as Partial<Record<string, string>>)[ids.length];
  return ids.length < 2
    ? `${last.says}, ${pays} points`
    : word
      ? `${ids.length} in a row, ${pays} points. ${word}`
      : `${ids.length} in a row, ${pays} points`;
};

export interface Watches {
  claps: boolean;
  after: number;
  lasts: number;
}
const { far: SEES, looks, claps, crowd: MOST } = table.watchers,
  luck = (own: number, salt: number): number => {
    const v = Math.sin(own * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
export const watches = (
  own: number,
  salt: number,
  far: number,
  { good, many, claps: had }: { good: boolean; many: number; claps: number },
): Watches | null => {
  if (far > SEES || luck(own, salt) > looks) return null;
  const hands = good && had < Math.min(MOST, 1 + many) && luck(own, salt + 0.5) < claps;
  return {
    claps: hands,
    after: 0.25 + 0.6 * luck(own, salt + 0.25),
    lasts: hands ? 2 + 1.6 * luck(own, 7) : 1.6 + 1.6 * luck(own, 5),
  };
};
