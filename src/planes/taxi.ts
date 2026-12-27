import bridges from "./bridges.json" with { type: "json" };
import { CRASH } from "../fly/flight.ts";
import { KINDS, offBody, offWing } from "./hull.ts";
import type { Run } from "./run.ts";

interface Pose {
  x: number;
  y: number;
  face: number;
  lift: number;
}
/** Whether something solid is at a place, so many metres over the ground and so wide around it. */
export type Solid = (x: number, y: number, high: number, round: number) => boolean;
export type Part = "nose" | "left wing" | "right wing" | "tail";
export const PARTS: readonly Part[] = ["nose", "left wing", "right wing", "tail"];
interface Point {
  ahead: number;
  aside: number;
  high: number;
  round: number;
  part: Part;
}
const EVERY = 1.5,
  BODY = 2,
  BLADE = 0.5,
  BELLY = 1.4,
  BRIDGE = 2.2,
  DECK = 7.5,
  TALL = 6;
const line = (
  from: readonly number[],
  to: readonly number[],
  round: number,
  part: (ahead: number) => Part,
): Point[] => {
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / EVERY);
  return Array.from({ length: n + 1 }, (_, k) => {
    const [ahead, aside, high] = from.map((v, q) => v + ((to[q] - v) * k) / n);
    return { ahead, aside, high, round, part: part(ahead) };
  });
};
/** What of each kind can touch something: nose, both sides of the body, tail, and the wings to their tips. */
export const OUTLINES: readonly (readonly Point[])[] = KINDS.map(({ long, wing: [root, tip] }) => {
  const end = (ahead: number): Part => (ahead > 0 ? "nose" : "tail"),
    side = BODY - BLADE;
  return [
    ...line([long + 1, 0, BELLY], [long + 1, 0, BELLY], BLADE, end).slice(0, 1),
    ...line([-long - 1, 0, 3], [-long - 1, 0, 3], BLADE, end).slice(0, 1),
    ...[1, -1].flatMap((s) => [
      ...line([long - 1.5, s * side, BELLY], [-long + 4, s * side, BELLY], BLADE, end),
      ...line([...root.map((v, q) => v * (q ? s : 1)), 2.4], [...tip.map((v, q) => v * (q ? s : 1)), 3.4], BLADE, () =>
        s > 0 ? "left wing" : "right wing",
      ),
    ]),
  ];
});
/** The bridges for the passengers, as the model of the terminal has them: from their free end to the house. */
export const atBridge: Solid = (x, y, high, round) =>
  high < DECK &&
  bridges.some(([ax, ay, bx, by]) => {
    const dx = bx - ax,
      dy = by - ay,
      k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - k * dx, y - ay - k * dy) < BRIDGE + round;
  });
/** Another plane on the ground, body and wings. */
export const atPlane =
  ({ kind, x, y, way }: { kind: number; x: number; y: number; way: number }): Solid =>
  (a, b, high, round) => {
    const c = Math.cos(way),
      s = Math.sin(way),
      dx = a - x,
      dy = b - y,
      ahead = dx * c + dy * s,
      aside = dy * c - dx * s;
    return high < TALL && (offBody(kind, ahead, aside) < BODY + round || offWing(kind, ahead, aside) < BLADE + round);
  };
const touches = ({ ahead, aside, high, round }: Point, { x, y, face, lift }: Pose, solid: Solid): boolean => {
  const c = Math.cos(face),
    s = Math.sin(face);
  return solid(x + c * ahead - s * aside, y + s * ahead + c * aside, lift + high, round);
};
/** The first part that would touch something in the new place and did not in the old one: what stands in something already may always get out. */
const meets = (kind: number, from: Pose, to: Pose, solid: Solid): Part | null =>
  OUTLINES[kind].find((p) => touches(p, to, solid) && !touches(p, from, solid))?.part ?? null;
/** One step along the ground or through the air. What meets something stays where it was, and stands. */
export const taxied = (
  kind: number,
  x: number,
  y: number,
  was: Run,
  run: Run,
  dt: number,
  solid: Solid,
): { x: number; y: number; run: Run; met: Part | null } => {
  const far = run.v * Math.cos(run.pitch) * dt,
    aside = run.slip * dt,
    to = {
      x: x + Math.cos(run.face) * far - Math.sin(run.face) * aside,
      y: y + Math.sin(run.face) * far + Math.cos(run.face) * aside,
    },
    met = meets(kind, { x, y, face: was.face, lift: was.lift }, { ...to, face: run.face, lift: run.lift }, solid);
  return met ? { x, y, run: { ...run, v: 0, slip: 0, face: was.face }, met } : { ...to, run, met };
};
const GENTLE = 1.5,
  LEAST = 0.12,
  MUCH = 0.6;
/** How broken it is after a touch, from 0 to 1. Slower than a man walks it leaves no mark; from `CRASH` on it is a wreck at once, and dents add up to one. */
export const dented = (had: number, v: number): number => {
  const fast = Math.abs(v);
  return fast < GENTLE ? had : fast >= CRASH ? 1 : Math.min(1, had + LEAST + (fast / CRASH) ** 2 * MUCH);
};
/** Where he can stand beside it when he gets out, the door first. */
export const exits = (kind: number, x: number, y: number, face: number): { x: number; y: number }[] => {
  const c = Math.cos(face),
    s = Math.sin(face),
    [ahead, aside] = KINDS[kind].door;
  return [
    [ahead, aside],
    [ahead, -aside],
    [-ahead, aside],
    [-ahead, -aside],
    [0, 0],
  ].map(([a, b]) => ({ x: x + c * a - s * b, y: y + s * a + c * b }));
};
