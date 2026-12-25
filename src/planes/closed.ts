import { bends, type Craft, type Helm, type Run } from "./run.ts";

/** No plane flies here, as in reality: one round place that holds 900 m around the Hill and around the War Memorial, up to 600 m over the ground. */
export const CLOSED = { x: -52, y: 387, far: 1050, high: 600 };
const ROOM = 110, /** Seconds of a dive that it still goes on falling, and metres on top of that. */ FALLS = 1.7, OVER = 70, CLIMBS = 0.6, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
interface Spot { x: number; y: number }
/** How near to the middle it comes if from now on it turns as hard as it can, to the left (1) or to the right (-1). */
const nearest = ({ x, y }: Spot, { face, v, craft }: { face: number; v: number; craft: Craft }, side: 1 | -1): number => { const r = Math.abs(v) / bends({ craft, v }), cx = x - Math.sin(face) * r * side - CLOSED.x, cy = y + Math.cos(face) * r * side - CLOSED.y; return Math.abs(Math.hypot(cx, cy) - r); };
/** The stick is taken out of his hands at the last moment at which a turn still stays outside; over the top he may fly, and does not come down there. Null while he may do what he likes. */
export const turned = (at: Spot, run: Run, helm: Helm): Helm | null => {
  if (run.down) return null;
  const dx = at.x - CLOSED.x, dy = at.y - CLOSED.y, far = Math.hypot(dx, dy), comes = dx * Math.cos(run.face) + dy * Math.sin(run.face) < 0, left = nearest(at, run, 1), right = nearest(at, run, -1), inside = far < CLOSED.far + ROOM / 2;
  if (!inside && (!comes || Math.max(left, right) > CLOSED.far + ROOM)) return null;
  const sinks = Math.max(0, -Math.sin(run.pitch) * run.v) * FALLS;
  if (run.lift - sinks > CLOSED.high + OVER) return null;
  if (!inside) return { ...helm, side: left > right ? -1 : 1, look: run.face, ahead: Math.max(0, helm.ahead) };
  const out = wrap(Math.atan2(dy, dx) - run.face);
  return { ahead: 1, side: run.lift > CLOSED.high ? 0 : -Math.max(-1, Math.min(1, out * 2)), hurry: helm.hurry, up: 0, tilt: CLIMBS, look: run.face };
};
