import * as THREE from "three";
import { pointed } from "./gothic.ts";
import type { Point, Segment } from "./plan.ts";
import { Shell, type Spot, type Tint } from "./shell.ts";

export type Side = readonly [out: number, up: number];
/** An opening in a wall: its middle and half its width along the wall, from `low` to `top`; a round one ends in a half circle, a pointed one in a pointed arch. */
export interface Hole {
  at: number;
  half: number;
  low: number;
  top: number;
  round: boolean;
  pointed?: boolean;
}
const ARC = 20;
export const outlineOf = ({ at, half, low, top, round, pointed: sharp }: Hole): Point[] => {
  if (sharp) return pointed(at, half, low, top - low - half * Math.sqrt(3));
  const spring = round ? top - half : top,
    head: Point[] = round
      ? Array.from({ length: ARC - 1 }, (_, k): Point => {
          const a = (Math.PI * (k + 1)) / ARC;
          return [at + half * Math.cos(a), spring + half * Math.sin(a)];
        })
      : [];
  return [[at - half, low], [at + half, low], [at + half, spring], ...head, [at - half, spring]];
};
const cross = (a: Point, b: Point): Point => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
};

/** Walls, mouldings and round things, put into one shape for each material. */
export class Mason extends Shell {
  /** A curved sheet through rows of points; neighbours share their corners, so that it looks smooth. */
  sheet(
    rows: readonly (readonly Spot[])[],
    tint: Tint | ((row: number, column: number) => Tint),
    uv?: (row: number, column: number) => [number, number],
    closed = false,
  ) {
    const o = this.at.length / 3,
      wide = rows[0].length;
    rows.forEach((row, j) => {
      row.forEach(([x, y, z], k) => {
        this.at.push(x, z, -y);
        this.uv.push(...(uv?.(j, k) ?? [k, j]));
        this.ink.push(...(typeof tint === "function" ? tint(j, k) : tint));
      });
    });
    for (let j = 1; j < rows.length; j += 1)
      for (let k = closed ? 0 : 1; k < wide; k += 1) {
        const l = (k + wide - 1) % wide,
          a = o + (j - 1) * wide + l,
          b = o + (j - 1) * wide + k,
          c = o + j * wide + k,
          d = o + j * wide + l;
        this.index.push(a, b, c, a, c, d);
      }
  }
  /** A flat outline on a wall, with openings, in metres along the wall and over its foot. */
  face(
    [ax, ay, bx, by]: Segment,
    foot: number,
    outline: readonly Point[],
    holes: readonly (readonly Point[])[],
    tint: Tint,
    out = 0,
  ) {
    const l = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / l,
      uy = (by - ay) / l,
      v = (r: readonly Point[]) => r.map(([x, y]) => new THREE.Vector2(x, y)),
      rim = v(outline),
      inner = holes.map(v),
      o = this.at.length / 3;
    for (const [s, h] of [...outline, ...holes.flat()]) {
      this.at.push(ax + ux * s + uy * out, foot + h, -(ay + uy * s - ux * out));
      this.uv.push(s, h);
      this.ink.push(...tint);
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rim, inner)) this.index.push(o + a, o + b, o + c);
  }
  /** The inside of an opening through a thick wall: its two sides and its head, and its foot where one does not walk. */
  reveal([ax, ay, bx, by]: Segment, foot: number, hole: Hole, thick: number, tint: Tint, sill = false) {
    const l = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / l,
      uy = (by - ay) / l,
      rim = outlineOf(hole),
      ring = sill ? [...rim, rim[0]] : [...rim.slice(1), rim[0]],
      at = ([s, h]: Point, d: number): Spot => [ax + ux * s + uy * d, ay + uy * s - ux * d, foot + h];
    let from = 0;
    for (let k = 1; k < ring.length; k += 1) {
      const to = from + Math.hypot(ring[k][0] - ring[k - 1][0], ring[k][1] - ring[k - 1][1]);
      this.quad(
        [at(ring[k - 1], 0), at(ring[k], 0), at(ring[k], thick), at(ring[k - 1], thick)],
        [
          [0, from],
          [0, to],
          [thick, to],
          [thick, from],
        ],
        tint,
      );
      from = to;
    }
  }
  /** A moulding: a section, out from the wall and up, drawn along a line with clean corners. The wall is on the left of the line. */
  course(path: readonly Point[], section: readonly Side[], tint: Tint, closed = false) {
    const n = path.length,
      turns = path.map((p, k): Point => {
        const before = k || closed ? cross(path[(k + n - 1) % n], p) : null,
          after = k < n - 1 || closed ? cross(p, path[(k + 1) % n]) : null,
          a = before ?? after ?? [0, 0],
          b = after ?? a,
          m = 1 + a[0] * b[0] + a[1] * b[1];
        return m < 0.05 ? a : [(a[0] + b[0]) / m, (a[1] + b[1]) / m];
      }),
      at = (k: number, [out, up]: Side): Spot => [path[k][0] + turns[k][0] * out, path[k][1] + turns[k][1] * out, up];
    for (let k = closed ? 0 : 1; k < n; k += 1)
      for (let s = 1; s < section.length; s += 1) {
        const j = (k + n - 1) % n;
        this.quad(
          [at(j, section[s - 1]), at(k, section[s - 1]), at(k, section[s]), at(j, section[s])],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          tint,
        );
      }
  }
  /** A turned thing: radius and height from its foot up. */
  turned([x, y]: Point, foot: number, section: readonly Side[], tint: Tint, round = 24, flutes = 0) {
    const n = flutes ? flutes * 4 : round,
      dent = [0, 0.045, 0.06, 0.045];
    this.sheet(
      section.map(([r, h]) =>
        Array.from({ length: n }, (_, k): Spot => {
          const a = (2 * Math.PI * k) / n,
            q = flutes ? r * (1 - dent[k % 4]) : r;
          return [x + q * Math.cos(a), y + q * Math.sin(a), foot + h];
        }),
      ),
      tint,
      undefined,
      true,
    );
  }
  /** A bar between two places in the air; one that climbs is as thick as one that lies. */
  beam([ax, ay, az]: Spot, [bx, by, bz]: Spot, thick: number, tint: Tint) {
    const far = Math.hypot(bx - ax, by - ay) || 0.01,
      tall = Math.min(thick * 3, (thick * Math.hypot(far, bz - az)) / far);
    this.box([ax, ay, bx, by], az - tall / 2, az + tall / 2, thick, tint, 0, 1, bz - az);
  }
  /** A box with its middle at a place, turned: long along the way it is turned, wide across. */
  block([x, y]: Point, turn: number, [a0, a1]: Point, [b0, b1]: Point, [low, high]: Point, tint: Tint) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      at = (a: number, b: number): Point => [x + c * a - s * b, y + s * a + c * b],
      mid = (b0 + b1) / 2;
    this.box([...at(a0, mid), ...at(a1, mid)], low, high, b1 - b0, tint);
  }
}
