import numbers from "./numbers.json" with { type: "json" };

/** Something on wheels at the moment of a crash, in map metres: its middle, its speed and how fast it turns, its weight in kilograms, its length and its width. */
export interface Clashing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  kilos: number;
  long: number;
  wide: number;
}
/** What a crash changes for one of them. */
export interface Change {
  vx: number;
  vy: number;
  spin: number;
}
export interface Clash {
  a: Change;
  b: Change /** How fast they came together at that spot, m/s. */;
  into: number;
}
const { bounces, rubs } = numbers.clash,
  STILL: Change = { vx: 0, vy: 0, spin: 0 };
const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;
/** Two stiff bodies touch at a spot; `n` points from the second to the first. The usual impulse for bodies that turn: what one gets the other loses, and steel that rubs along steel turns both. */
export const clash = (a: Clashing, b: Clashing, at: { x: number; y: number }, n: { x: number; y: number }): Clash => {
  const [ax, ay, bx, by] = [at.x - a.x, at.y - a.y, at.x - b.x, at.y - b.y],
    turns = (c: Clashing): number => (c.kilos * (c.long * c.long + c.wide * c.wide)) / 12,
    ia = turns(a),
    ib = turns(b);
  const vx = a.vx - a.spin * ay - (b.vx - b.spin * by),
    vy = a.vy + a.spin * ax - (b.vy + b.spin * bx),
    into = -(vx * n.x + vy * n.y);
  if (into <= 0) return { a: STILL, b: STILL, into: 0 };
  const t = { x: -n.y, y: n.x },
    along = vx * t.x + vy * t.y,
    eases = (d: { x: number; y: number }): number =>
      1 / a.kilos + 1 / b.kilos + cross(ax, ay, d.x, d.y) ** 2 / ia + cross(bx, by, d.x, d.y) ** 2 / ib;
  const push = ((1 + bounces) * into) / eases(n),
    rub = Math.max(-rubs * push, Math.min(rubs * push, -along / eases(t))),
    jx = n.x * push + t.x * rub,
    jy = n.y * push + t.y * rub;
  return {
    a: { vx: jx / a.kilos, vy: jy / a.kilos, spin: cross(ax, ay, jx, jy) / ia },
    b: { vx: -jx / b.kilos, vy: -jy / b.kilos, spin: -cross(bx, by, jx, jy) / ib },
    into,
  };
};
