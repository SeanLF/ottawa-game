import { ShapeUtils, Vector2 } from "three";
import { PLACES } from "./kiweki.ts";
import type { sheet } from "./mesh-sheet.ts";
import shapes from "./tenasco.json" with { type: "json" };
import { band, boulder, penOf } from "./wall-bands.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];
interface Shape {
  scale: number;
  left?: boolean;
  face: number;
  foot: number[];
  gap?: number;
  thick?: number;
  rock?: { size: number[]; up: number; seed: number; turn?: number };
  plates: [number, number[][], number?, number?][];
  pairs?: [number, number, number?, number?][];
}
const table = shapes as unknown as Record<string, Shape>;
const RUST = [0.165, 0.068, 0.036],
  ROCK = [0.43, 0.42, 0.395],
  PALE = [0.5, 0.51, 0.52];
const softer = (ring: Point[]): Point[] =>
  ring.flatMap((p, k) => {
    const q = ring[(k + 1) % ring.length];
    return [p.map((v, i) => v * 0.78 + q[i] * 0.22), p.map((v, i) => v * 0.22 + q[i] * 0.78)];
  });
const plate = (
  s: Sheet,
  to: (p: Point) => Point,
  ring: Point[],
  aside: number,
  thick: number,
  tone: number[],
  turned = 0,
) => {
  const d = penOf(s),
    c = Math.cos(turned),
    k = Math.sin(turned),
    at = ([u, v]: Point, e: number) => to([u * c, aside + e + u * k, v]),
    tris = ShapeUtils.triangulateShape(
      ring.map(([u, v]) => new Vector2(u, v)),
      [],
    ),
    origin = to([0, 0, 0]),
    way = (v: Point) => to(v).map((q, i) => q - origin[i]),
    n = way([-k, c, 0]);
  for (const e of [-1, 1])
    for (const t of tris)
      d.face(
        t.map((q) => at(ring[q], (e * thick) / 2)),
        n.map((v) => v * e),
        "plaster",
        tone,
      );
  const turn = Math.sign(ShapeUtils.area(ring.map(([u, v]) => new Vector2(u, v)))) || 1;
  ring.forEach((a, q) => {
    const b = ring[(q + 1) % ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-4) return;
    d.face(
      [at(a, -thick / 2), at(b, -thick / 2), at(b, thick / 2), at(a, thick / 2)],
      way([((b[1] - a[1]) / l) * turn * c, ((b[1] - a[1]) / l) * turn * k, ((a[0] - b[0]) / l) * turn]),
      "plaster",
      tone.map((v) => v * 1.25),
    );
  });
};
export const beast = (name: string) => (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const shape = table[name],
    { scale, foot, face, rock, plates, gap = 0.075, pairs = [[0, 0]], thick = 0.014 } = shape,
    [px, py, pz, wx, wy] = PLACES[name],
    a = (face * Math.PI) / 180,
    high = rock ? rock.up : 0;
  if (rock)
    boulder(s, [px, py, pz], rock.size, ROCK, detail, {
      seed: rock.seed,
      turn: face + (rock.turn ?? 0),
      rough: 0.14,
      peak: 1.4,
    });
  for (const [ahead, aside, lift = 0, more = 0] of pairs)
    for (const [offset, ring, turned = 0, tilt = 0] of plates) {
      if (!detail && Math.abs(offset) % 2 === 1 && plates.length > 4) continue;
      const z0 = (foot[1] - Math.max(...ring.map((p) => p[1]))) * scale,
        t = a + (more * Math.PI) / 180,
        [e, q] = [Math.cos(t), Math.sin(t)],
        to = ([u, v, z]: Point) => {
          const w = v + (z - z0) * tilt;
          return [px + (u + ahead) * e - (w + aside) * q, py + (u + ahead) * q + (w + aside) * e, pz + high + lift + z];
        };
      const metres = ring.map(([x, y]) => [(x - foot[0]) * scale * (shape.left ? -1 : 1), (foot[1] - y) * scale]);
      plate(
        s,
        to,
        detail && metres.length < 60 ? softer(metres) : metres,
        offset * gap,
        detail ? thick : 0.05,
        RUST.map((v) => v * (1 + 0.1 * Math.sin(offset * 5 + 1))),
        (turned * Math.PI) / 180,
      );
    }
  const l = Math.hypot(px - wx, py - wy),
    o = [(px - wx) / l, (py - wy) / l],
    t = [-o[1], o[0]],
    shift = rock ? rock.size[0] / 2 + 0.5 : 2.1,
    m = [wx + o[0] * 2.25 + t[0] * shift, wy + o[1] * 2.25 + t[1] * shift],
    g = pz + 0.02,
    board = (u: number, e: number, z: number) => [m[0] + t[0] * u + o[0] * e, m[1] + t[1] * u + o[1] * e, g + z],
    d = penOf(s);
  d.face(
    [board(-0.62, -0.12, 0.72), board(0.62, -0.12, 0.72), board(0.62, 0.16, 0.95), board(-0.62, 0.16, 0.95)],
    [-o[0] * 0.6, -o[1] * 0.6, 0.75],
    "plaster",
    PALE,
  );
  band(s, [board(-0.62, 0, 0.67), board(0.62, 0, 0.67)], [-0.13, 0.13], [0, 0.05], "bronze", PALE);
  for (const u of [-0.5, 0.5]) s.bar(board(u, 0.05, -0.2), board(u, 0, 0.72), 0.045, "bronze", [...o, 0], 0.045, PALE);
};
