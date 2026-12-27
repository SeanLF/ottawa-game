/** A place on the way of a turn: where the rear axle is, where the nose points, and whether the wheels roll forward or back. */
export interface Pose {
  x: number;
  y: number;
  face: number;
  way: 1 | -1;
}
interface Start {
  x: number;
  y: number;
  face: number;
}
const STEP = 0.25;
const arc = (out: Pose[], radius: number, turn: number, way: 1 | -1): void => {
  const from = out[out.length - 1],
    n = Math.max(1, Math.ceil((radius * turn) / STEP)),
    side = way;
  for (let k = 1; k <= n; k += 1) {
    const a = from.face + (turn * k) / n;
    out.push({
      x: from.x + side * radius * (Math.sin(a) - Math.sin(from.face)),
      y: from.y - side * radius * (Math.cos(a) - Math.cos(from.face)),
      face: a,
      way,
    });
  }
};
const straight = (out: Pose[], long: number, way: 1 | -1): void => {
  const from = out[out.length - 1],
    n = Math.ceil(long / STEP);
  for (let k = 1; k <= n; k += 1)
    out.push({
      x: from.x + (way * Math.cos(from.face) * long * k) / n,
      y: from.y + (way * Math.sin(from.face) * long * k) / n,
      face: from.face,
      way,
    });
};
/** Turns round to the lane `across` metres to the left: in one sweep where the street is wide enough for it, else forward, back and forward again. It ends level with where it began, after `back` metres in reverse at first. */
export const round = (start: Start, across: number, radius: number, back = 0): Pose[] => {
  const out: Pose[] = [{ ...start, way: back > 0 ? -1 : 1 }];
  if (back > 0) straight(out, back, -1);
  if (across >= radius * 2) {
    arc(out, radius, Math.PI / 2, 1);
    straight(out, across - radius * 2, 1);
    arc(out, radius, Math.PI / 2, 1);
    return out;
  }
  const first = Math.acos((2 - across / radius) / 4);
  arc(out, radius, first, 1);
  arc(out, radius, Math.PI - first * 2, -1);
  arc(out, radius, first, 1);
  return out;
};
/** How fast it may go here, so that it stands when the wheels change their way. */
export const paceAt = (way: readonly Pose[], k: number, most: number, brakes: number): number => {
  let far = 0;
  for (let i = k; i + 1 < way.length && far < 8; i += 1) {
    if (way[i + 1].way !== way[Math.max(k, 1)].way) break;
    far += Math.hypot(way[i + 1].x - way[i].x, way[i + 1].y - way[i].y);
    if (i + 2 === way.length) return most;
  }
  return Math.min(most, Math.sqrt(2 * brakes * far) + 0.35);
};
