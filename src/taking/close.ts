/** What moves near him, or he himself: a body with a front, a rear and a width. */
export interface Moving {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  v: number;
  front: number;
  rear: number;
  wide: number;
}
export interface Beside {
  along: number;
  gap: number;
  speed: number;
}

/** Metres between the two when they pass, and metres a second: on foot a car is enough, two that both drive have to mean it. */
export const CLOSE = { foot: { gap: 0.75, speed: 9 }, ride: { gap: 0.55, speed: 22 } } as const;
const NEAR = 14;
/** Where it is as seen from him: how far it still has to go until it is level with him, and what is left between them. */
const beside = (me: Moving, o: Moving): Beside | null => {
  const ex = o.x - me.x,
    ey = o.y - me.y,
    vx = o.dx * o.v - me.dx * me.v,
    vy = o.dy * o.v - me.dy * me.v,
    speed = Math.hypot(vx, vy);
  if (speed < 1 || Math.abs(ex) + Math.abs(ey) > NEAR * 2 || Math.abs(o.z - me.z) > 3) return null;
  const ux = vx / speed,
    uy = vy / speed,
    off = Math.abs(ey * ux - ex * uy);
  /** Half of what a body shows to the way they pass each other. */
  const half = (b: Moving): number =>
    (Math.abs(b.dx * uy - b.dy * ux) * (b.front - b.rear)) / 2 + (Math.abs(b.dx * ux + b.dy * uy) * b.wide) / 2;
  return { along: ex * ux + ey * uy, gap: off - half(me) - half(o), speed };
};
/** It was before him a moment ago, is past him now, and nothing but air was between them. */
const missed = (was: Beside | undefined, now: Beside | null, sort: keyof typeof CLOSE): boolean =>
  was !== undefined &&
  now !== null &&
  was.along < 0 &&
  now.along >= 0 &&
  now.gap > 0 &&
  now.gap < CLOSE[sort].gap &&
  now.speed >= CLOSE[sort].speed;
/** Watches all that rolls near him, once a frame. */
export const misses = () => {
  let had = new Map<object, Beside>();
  return {
    step: (me: Moving, all: readonly Moving[], sort: keyof typeof CLOSE): number | null => {
      const now = new Map<object, Beside>();
      let much: number | null = null;
      for (const o of all) {
        if (Math.abs(o.x - me.x) > NEAR || Math.abs(o.y - me.y) > NEAR) continue;
        const at = beside(me, o);
        if (!at) continue;
        if (missed(had.get(o), at, sort)) much = Math.max(much ?? 0, at.speed);
        now.set(o, at);
      }
      had = now;
      return much;
    },
    /** He was hit, or is elsewhere: nothing of before counts. */
    clear: (): void => {
      had = new Map();
    },
  };
};
