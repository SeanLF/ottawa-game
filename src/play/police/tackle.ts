import type { Spot } from "./foot-pursuit.ts";

export interface Tackling {
  from: number;
  flies: number;
  lasts: number;
  opens: number;
  arms: number;
  grasp: number;
  least: number;
  clears: number;
  down: number;
  rises: number;
  again: number;
  next: number;
}
export const meets = (from: Spot, to: Spot, vx: number, vy: number, pace: number, most = 2.5): Spot => {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    a = vx * vx + vy * vy - pace * pace,
    b = dx * vx + dy * vy,
    c = dx * dx + dy * dy,
    root = b * b - a * c;
  let t = most;
  if (Math.abs(a) < 1e-6) {
    if (b < 0) t = -c / (2 * b);
  } else if (root >= 0) {
    const s = Math.sqrt(root),
      all = [(-b - s) / a, (-b + s) / a].filter((q) => q > 0);
    if (all.length) t = Math.min(...all);
  }
  t = Math.min(most, t);
  return { x: to.x + vx * t, y: to.y + vy * t };
};
export interface Dive {
  since: number;
  way: number;
  got: number | null;
}
export const jumps = (
  from: Spot,
  to: Spot,
  vx: number,
  vy: number,
  { from: near, flies, least, lasts }: Tackling,
): number | null => {
  if (Math.hypot(vx, vy) < least) return null;
  const at = meets(from, to, vx, vy, flies, lasts),
    far = Math.hypot(to.x - from.x, to.y - from.y);
  return far < near ? Math.atan2(at.y - from.y, at.x - from.x) : null;
};
export const grabs = (
  d: Dive,
  p: Spot,
  to: Spot,
  high: number,
  t: number,
  { arms, grasp, lasts, opens, clears }: Tackling,
): boolean =>
  d.got === null &&
  t - d.since > opens &&
  t - d.since < lasts &&
  high < clears &&
  Math.hypot(p.x + Math.cos(d.way) * arms - to.x, p.y + Math.sin(d.way) * arms - to.y) < grasp;
export const SADDLE = { from: 2.9, least: 3.5, high: 0.95, near: 4.5, slow: 2.6, takes: 0.45, aside: 1.1 };
export type Lying = "flies" | "holds" | "down" | "rises" | null;
export const lying = (d: Dive | undefined, t: number, { lasts, down, rises }: Tackling): Lying => {
  if (!d) return null;
  if (d.got !== null) return "holds";
  const past = t - d.since - lasts;
  return past < 0 ? "flies" : past < down ? "down" : past < down + rises ? "rises" : null;
};

type Task = "follows" | "beside" | "passes" | "blocks" | "clears";
export interface Riding {
  does: Task;
  since: number;
  side: 1 | -1;
  x: number;
  y: number;
  way: number;
  there: boolean;
}
export const rider = (t: number): Riding => ({ does: "follows", since: t, side: 1, x: 0, y: 0, way: 0, there: false });
const BESIDE = { along: 5, off: 7, stays: 2.4 },
  STANDS = 8,
  CLEARS = { left: 1.3, fast: 3.2, wide: 2.4, takes: 1.6 },
  WINS = 0.85,
  COMES = 1.5,
  BRAKES = 5,
  PULL = 0.9;
export const before = (speed: number): number => 7 + speed * 2.2;
export const tasks = (
  was: Riding,
  {
    t,
    fast,
    speed,
    gallops,
    along,
    off,
    stops,
    taken,
    me,
    way,
  }: {
    t: number;
    fast: boolean;
    speed: number;
    gallops: number;
    along: number;
    off: number;
    stops: number;
    taken: boolean;
    me: Spot;
    way: number;
  },
): Riding => {
  const go = (does: Task): Riding => ({ ...was, does, since: t, there: false }),
    c = Math.cos(way),
    s = Math.sin(way);
  if (!fast)
    return was.does === "follows" || (was.does === "blocks" && t - was.since < STANDS && along > 0)
      ? was
      : go("follows");
  switch (was.does) {
    case "follows":
      return Math.abs(along) < BESIDE.along && Math.abs(off) < BESIDE.off
        ? { ...go("beside"), side: off < 0 ? -1 : 1 }
        : was;
    case "beside":
      return Math.abs(along) > BESIDE.along * 2.4
        ? go("follows")
        : t - was.since > BESIDE.stays && !taken && speed < gallops * WINS
          ? go("passes")
          : was;
    case "passes": {
      if (taken || speed > gallops * WINS) return go("beside");
      const far = along + stops;
      return along > before(speed)
        ? { ...go("blocks"), x: me.x + c * far, y: me.y + s * far, way: way + (was.side * Math.PI) / 2 }
        : along < -BESIDE.along * 2.4
          ? go("follows")
          : was;
    }
    case "blocks": {
      if (along < -2 || t - was.since > STANDS) return go("follows");
      if (speed > CLEARS.fast && along / speed < CLEARS.left && off * was.side > -0.4 && Math.abs(off) < CLEARS.wide)
        return go("clears");
      return was.there || Math.hypot(me.x + c * along - s * off - was.x, me.y + s * along + c * off - was.y) > COMES
        ? was
        : { ...was, there: true };
    }
    case "clears":
      return t - was.since > CLEARS.takes ? go("follows") : was;
  }
};
export const rein = (
  { does, side, x, y, way: across, there }: Riding,
  p: Spot,
  me: Spot,
  way: number,
  speed: number,
  { trots, gallops }: { trots: number; gallops: number },
): { way: number; pace: number } => {
  if (does === "clears") return { way: across, pace: trots };
  if (does === "blocks") {
    const far = Math.hypot(x - p.x, y - p.y);
    return there
      ? { way: across, pace: 0 }
      : { way: Math.atan2(y - p.y, x - p.x), pace: Math.min(gallops, Math.sqrt(2 * BRAKES * far)) };
  }
  const c = Math.cos(way),
    s = Math.sin(way),
    along = (p.x - me.x) * c + (p.y - me.y) * s,
    off = (p.y - me.y) * c - (p.x - me.x) * s,
    left = side * (does === "beside" ? 3 : 2.8) - off,
    wants = does === "passes" ? gallops : Math.max(0, Math.min(gallops, speed + (1 - along) * PULL));
  return { way: way + Math.atan2(left, Math.max(4, wants * 0.8, does === "follows" ? 1 - along : 0)), pace: wants };
};
