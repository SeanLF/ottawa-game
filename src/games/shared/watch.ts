import { z } from "zod";
import data from "./watch.json" with { type: "json" };

const n = z.number().positive();
export const senses = z
  .strictObject({
    /** The light: how far and how wide to each side. */ beam: n,
    angle: n.max(Math.PI / 2),
    /** After how many seconds a guard is sure of him: right before him, and at the end of the light. */ gets: z.tuple([
      n,
      n,
    ]),
    /** What he sees beside the light: how far, how wide to each side, after how many seconds; and what he forgets in a second. */ side: n,
    wide: n,
    aside: n,
    forgets: n,
    /** How far he hears somebody run, and walk upright, and from what pace on it is a run. */ stamps: n,
    steps: n,
    runs: n,
    /** Seconds he keeps looking for what he saw or heard. */ listens: n,
    /** His own pace on his round, and towards what he saw or heard. */ patrol: n,
    hurries: n,
  })
  .parse(data);
/** A round of one guard: a floor and at least two places he goes between, for ever. */
export const round = z.strictObject({
  level: z.number().int(),
  path: z.array(z.tuple([z.number(), z.number()])).min(2),
});
export type Round = z.infer<typeof round>;

export interface Spot {
  x: number;
  y: number;
  z: number;
  level: number | null;
}
export interface Him extends Spot {
  speed: number /** 1 when he crouches. */;
  low: number;
  jumps: boolean;
}
export interface Guard extends Spot {
  path: Round["path"];
  next: number;
  face: number /** What he saw or heard, and until when he looks for it. */;
  mind: Spot | null;
  until: number /** 1: he has him. */;
  sure: number;
  goes: number;
}

export const TALL = 1.22,
  LOW = 0.8;
const away = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y),
  to = (a: Spot, b: Spot): number => Math.atan2(b.y - a.y, b.x - a.x);
/** Whether they stand on the same floor. */
const beside = (a: Spot, b: Spot): boolean => a.level === b.level && Math.abs(a.z - b.z) < 1.4;

/** How sure a guard gets of him in a second: 1 and he has him. Quickly right before him, slowly at the end of the light, and beside the light only close by. */
export const sees = (dx: number, dy: number, face: number, low: number): number => {
  const far = Math.hypot(dx, dy),
    less = 1 - 0.55 * Math.min(1, Math.max(0, low)),
    ahead = far ? (dx * Math.cos(face) + dy * Math.sin(face)) / far : 1,
    range = senses.beam * less,
    [near, end] = senses.gets;
  if (far <= range && ahead >= Math.cos(senses.angle)) return 1 / (near + (end - near) * (far / range));
  return far <= senses.side * less && ahead >= Math.cos(senses.wide) ? 1 / senses.aside : 0;
};
/** Whether he hears him, and looks round. Whoever is low makes no sound. */
export const hears = (far: number, pace: number, low: number, jumps: boolean): boolean =>
  low < 0.3 && far < (jumps || pace >= senses.runs ? senses.stamps : pace > 1 ? senses.steps : 0);
export const exposure = (was: number, dt: number, sure: number): number =>
  sure > 0 ? Math.min(1, was + dt * sure) : Math.max(0, was - dt * senses.forgets);

export const posted = ({ level, path }: Round, floor: number): Guard => ({
  x: path[0][0],
  y: path[0][1],
  z: floor,
  level,
  path,
  next: 1,
  face: Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0]),
  mind: null,
  until: 0,
  sure: 0,
  goes: 0,
});

/** One guard, a moment later. `clear` says whether nothing stands between two places at a height. */
export const watches = (
  g: Guard,
  him: Him,
  now: number,
  dt: number,
  clear: (a: Spot, b: Spot, height: number) => boolean,
): Guard => {
  const post: Spot = { x: g.path[g.next][0], y: g.path[g.next][1], z: g.z, level: g.level },
    mind = g.mind && now < g.until ? g.mind : null;
  const looks = mind !== null && mind.level === g.level && clear(g, mind, TALL),
    goal = looks ? mind : post,
    far = away(g, goal),
    there = far < 0.28;
  const turn = to(g, mind ?? goal) - g.face,
    face = g.face + Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 5);
  const pace = there ? 0 : looks ? senses.hurries : senses.patrol,
    share = far ? Math.min(1, (dt * pace) / far) : 0;
  const x = g.x + (goal.x - g.x) * share,
    y = g.y + (goal.y - g.y) * share,
    near = beside(g, him);
  const sure = near && clear(g, him, him.low > 0.5 ? LOW : TALL) ? sees(him.x - x, him.y - y, face, him.low) : 0,
    heard = near && hears(away(g, him), him.speed, him.low, him.jumps);
  const met =
    sure > 0 || heard
      ? { mind: { x: him.x, y: him.y, z: him.z, level: him.level }, until: now + senses.listens }
      : { mind, until: g.until };
  return {
    ...g,
    x,
    y,
    face,
    ...met,
    goes: pace,
    next: !looks && there ? (g.next + 1) % g.path.length : g.next,
    sure: exposure(g.sure, dt, sure),
  };
};
/** Something makes a noise there, and he goes to look. */
export const called = (g: Guard, there: Spot, now: number): Guard => ({
  ...g,
  mind: { ...there },
  until: now + senses.listens,
});
