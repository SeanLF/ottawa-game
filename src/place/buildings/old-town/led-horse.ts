import { CatmullRomCurve3, Vector3 } from "three";
import { wrap } from "../../../base/core/angle-wrap.ts";
import { type Moment, type Path, type Spot, spot } from "../../../life/public-transport/timetable.ts";
import rules from "./trams.json" with { type: "json" };

export interface Led {
  x: number;
  z: number;
  turn: number;
  v: number;
}
const { team: H, led: PACE } = rules.horse.car,
  OUT = 3,
  OVER = 2.4;
const way = new CatmullRomCurve3(
    [
      [0, H],
      [0, H + 1],
      [-OUT / 2, H + 2.5],
      [-OUT, H + 1],
      [-OUT, H - 2],
      [-OUT, 2 - H],
      [-OUT / 2, -H],
      [-0.12, -H - OVER * 0.62],
      [0, -H - OVER],
    ].map(([x, z]) => new Vector3(x, 0, z)),
    false,
    "centripetal",
  ),
  long = way.getLength(),
  point = new Vector3(),
  ahead = new Vector3();
export const TAKES = (long + OVER) / PACE;
export const ledAt = (t: number, out: Led): Led => {
  const s = Math.min(TAKES, Math.max(0, t)) * PACE;
  out.v = t > 0 && t < TAKES ? (s < long ? PACE : -PACE) : 0;
  if (s >= long) {
    out.x = 0;
    out.z = -H - OVER + (s - long);
    out.turn = Math.PI;
    return out;
  }
  way.getPointAt(s / long, point);
  way.getTangentAt(s / long, ahead);
  out.x = point.x;
  out.z = point.z;
  out.turn = Math.atan2(ahead.x, ahead.z);
  return out;
};
export interface Guided {
  since: number;
  x: number;
  y: number;
  face: number;
  v: number;
  ex: number;
  ey: number;
  off: number;
}
export const unled = (): Guided => ({ since: TAKES, x: 1e9, y: 0, face: 0, v: 0, ex: 0, ey: 0, off: 0 });
export const leading = ({ since }: Guided): boolean => since > 0 && since < TAKES;
const AT_END = 0.6,
  HALF = 1,
  EASES = 1.1,
  FAR = 3,
  mid: Spot = { x: 0, y: 0, dx: 1, dy: 0, kind: 0 },
  fore = { ...mid },
  aft = { ...mid },
  round: Led = { x: 0, z: 0, turn: 0, v: 0 };
const goes = (p: Guided, x: number, y: number, face: number, fresh: boolean, dt: number): void => {
  if (fresh) {
    const near = Math.hypot(p.x - x, p.y - y) < FAR,
      off = p.face - face;
    p.ex = near ? p.x - x : 0;
    p.ey = near ? p.y - y : 0;
    p.off = near ? wrap(off) : 0;
  }
  const fades = Math.exp(-EASES * dt);
  p.ex *= fades;
  p.ey *= fades;
  p.off *= fades;
  p.x = x + p.ex;
  p.y = y + p.ey;
  p.face = face + p.off;
};
export const guide = (
  p: Guided,
  { path, now: { s, stop }, turns }: { path: Path; now: Moment; turns: number },
  car: { x: number; y: number; v: number },
  dt: number,
): void => {
  const back = Math.abs(s - turns) < AT_END;
  if (stop >= 0 && (back || s < AT_END || s > path.long - AT_END)) {
    const fresh = p.since <= 0;
    p.since = Math.max(0, p.since) + dt;
    spot(path, (back ? turns : 0) + AT_END, mid);
    const { x, z, turn, v } = ledAt(p.since, round);
    p.v = v;
    goes(
      p,
      car.x - mid.dx * z + mid.dy * x,
      car.y - mid.dy * z - mid.dx * x,
      Math.atan2(-mid.dy, -mid.dx) + turn,
      fresh,
      dt,
    );
    return;
  }
  const end = (s <= turns ? turns : path.long) - 0.3,
    at = s + H,
    last = Math.min(at, end),
    over = at - last;
  spot(path, last, mid);
  spot(path, Math.max(0, last - HALF), aft);
  spot(path, Math.min(end, last + HALF), fore);
  const fresh = p.since >= 0;
  p.since = -1;
  p.v = car.v;
  goes(p, mid.x + mid.dx * over, mid.y + mid.dy * over, Math.atan2(fore.y - aft.y, fore.x - aft.x), fresh, dt);
};
