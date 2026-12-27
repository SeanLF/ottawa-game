import table from "./tricks.json" with { type: "json" };

/** The ride that he has fallen off: it slides on a little, lies on its side, and comes back to him while he gets up. */
export interface Lost {
  ride: string;
  x: number;
  y: number;
  z: number;
  face: number;
  vx: number;
  vy: number /** How far it is over, in radians. */;
  roll: number;
  to: number;
  from: { x: number; y: number; roll: number } | null;
}
const SLIDES = 2.6,
  OVER = 9,
  COMES = 0.45,
  lies = table.lies as Partial<Record<string, number>>;
const smooth = (k: number): number => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
export const lost = (
  ride: string,
  at: { x: number; y: number; z: number; face: number; vx: number; vy: number },
  side: 1 | -1,
): Lost => ({ ride, ...at, roll: 0, to: (lies[ride] ?? 0) * side, from: null });
/** A moment later. `gets` is how far he is on his feet again, and `him` where he stands. */
export const slides = (
  l: Lost,
  gets: number,
  him: { x: number; y: number },
  ground: (x: number, y: number) => number,
  dt: number,
): Lost => {
  if (gets > COMES) {
    const from = l.from ?? { x: l.x, y: l.y, roll: l.roll },
      k = smooth((gets - COMES) / (1 - COMES)),
      x = from.x + (him.x - from.x) * k,
      y = from.y + (him.y - from.y) * k;
    return { ...l, from, x, y, z: ground(x, y), roll: from.roll * (1 - k), vx: 0, vy: 0 };
  }
  const less = Math.exp(-SLIDES * dt),
    x = l.x + l.vx * dt,
    y = l.y + l.vy * dt;
  return {
    ...l,
    x,
    y,
    z: ground(x, y),
    vx: l.vx * less,
    vy: l.vy * less,
    roll: l.roll + (l.to - l.roll) * (1 - Math.exp(-OVER * dt)),
  };
};
