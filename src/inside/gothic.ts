import type { Mason } from "./mason.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const CURVE = 6,
  SLIM = 0.9;
/** A pointed arch over a straight opening: each half is a part of a circle round the foot of the other one. */
export const pointed = (at: number, half: number, low: number, straight: number, curve = CURVE): Point[] => {
  const spring = low + straight,
    arc = Array.from({ length: curve + 1 }, (_, k): Point => {
      const a = ((Math.PI / 3) * k) / curve;
      return [at - half + 2 * half * Math.cos(a), spring + 2 * half * Math.sin(a)];
    });
  return [
    [at - half, low],
    [at + half, low],
    ...arc,
    ...arc
      .slice(0, -1)
      .reverse()
      .map(([s, h]): Point => [2 * at - s, h]),
  ];
};
/** How high such an arch is, from 1 in its middle to 0 at its foot, `u` of its half width away from the middle. */
export const lancet = (u: number): number => Math.sqrt(Math.max(0, 4 - (1 + Math.min(1, Math.abs(u))) ** 2) / 3);

/** A wall by itself: metres along it, and metres out from it to who looks at it. */
export interface Plane {
  line: Segment;
  long: number;
  spot: (along: number, out: number) => Point;
}
export const planeOf = (line: Segment): Plane => {
  const long = Math.hypot(line[2] - line[0], line[3] - line[1]),
    ux = (line[2] - line[0]) / long,
    uy = (line[3] - line[1]) / long;
  return { line, long, spot: (s, out) => [line[0] + ux * s + uy * out, line[1] + uy * s - ux * out] };
};
/** One side of a room with many sides, seen from its middle: how far it is away, in which direction, and half its length. */
export const facet = ([x, y]: Point, far: number, turn: number, half: number): Plane => {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return planeOf([x + c * far - s * half, y + s * far + c * half, x + c * far + s * half, y + s * far - c * half]);
};

export interface Arch {
  at: number;
  half: number;
  straight: number;
}
const over = (a: Arch): Point[] => pointed(a.at, a.half, 0, a.straight).slice(2).reverse(),
  slim = (a?: Arch, b?: Arch): boolean => a !== undefined && b !== undefined && b.at - b.half - a.at - a.half < SLIM;
/** The outline of a wall that stands on arches. Between two that are close together it ends above the ground, on a shaft. */
export const onArches = (head: readonly Point[], arches: readonly Arch[]): Point[] => [
  head[0],
  ...arches.flatMap((a, k): Point[] => [
    ...(slim(arches[k - 1], a) ? [] : [[a.at - a.half, 0] as Point]),
    ...over(a),
    ...(slim(a, arches[k + 1]) ? [] : [[a.at + a.half, 0] as Point]),
  ]),
  ...head.slice(1),
];
/** The inside of those arches through the thickness of the wall, and a moulding round the head of each. */
export const soffits = (
  wall: Mason,
  trim: Mason,
  p: Plane,
  foot: number,
  arches: readonly Arch[],
  thick: number,
  tint: Tint,
): void => {
  const at = ([s, h]: Point, out: number): Spot => [...p.spot(s, out), foot + h];
  arches.forEach((a, k) => {
    const curve = over(a),
      ring: Point[] = [
        ...(slim(arches[k - 1], a) ? [] : [[a.at - a.half, 0] as Point]),
        ...curve,
        ...(slim(a, arches[k + 1]) ? [] : [[a.at + a.half, 0] as Point]),
      ],
      rim = over({ ...a, half: a.half + 0.17 });
    for (let j = 1; j < ring.length; j += 1)
      wall.quad(
        [at(ring[j - 1], 0), at(ring[j], 0), at(ring[j], -thick), at(ring[j - 1], -thick)],
        [
          [0, ring[j - 1][1]],
          [0, ring[j][1]],
          [thick, ring[j][1]],
          [thick, ring[j - 1][1]],
        ],
        tint,
      );
    trim.face(p.line, foot, [...curve, ...rim.reverse()], [], tint.map((v) => v * 1.12) as Tint, 0.07);
  });
};
/** Lancets with their deep sides, and what one sees behind them. */
export const lancets = (
  wall: Mason,
  behind: Mason,
  p: Plane,
  foot: number,
  holes: readonly (readonly Point[])[],
  deep: number,
  tint: Tint,
  light: Tint,
): void => {
  const at = ([s, h]: Point, out: number): Spot => [...p.spot(s, out), foot + h];
  for (const ring of holes) {
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length];
      wall.quad(
        [at(a, 0), at(b, 0), at(b, -deep), at(a, -deep)],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        tint,
      );
    });
    behind.face(p.line, foot, ring, [], light, -deep);
  }
};
/** A rib of stone along a way through the air. */
export const rib = (m: Mason, way: (u: number) => Spot, parts: number, thick: number, tint: Tint): void => {
  let last = way(0);
  for (let k = 1; k <= parts; k += 1) {
    const next = way(k / parts);
    m.beam(last, next, thick, tint);
    last = next;
  }
};
/** A carved knot where ribs meet. */
export const boss = (m: Mason, [x, y, z]: Spot, r: number, tint: Tint): void =>
  m.turned(
    [x, y],
    z - r,
    [
      [0.01, 0],
      [r * 0.7, r * 0.25],
      [r, r * 0.8],
      [r * 0.8, r * 1.4],
    ],
    tint,
    8,
  );
