import * as THREE from "three";
import { outlineOf as doorOutline, type Opening } from "../../../base/contracts/arch.ts";
import type { Emitter } from "../../street/furniture/light-emitters.ts";
import { pointed } from "./gothic.ts";
import type { Point, Segment } from "./plan.ts";
import type { Setting } from "./seats.ts";
import { Shell, type Spot, type Tint } from "./triangle-buffer.ts";

export type Side = readonly [out: number, up: number];
export interface Hole extends Pick<Opening, "head" | "spring"> {
  at: number;
  half: number;
  low: number;
  top: number;
  round: boolean;
  pointed?: boolean;
}
const ARC = 20;
export const outlineOf = ({ at, half, low, top, round, pointed: sharp, head, spring: rise }: Hole): Point[] => {
  if (head) return doorOutline({ open: half, high: top - low, head, spring: rise }).map(([x, y]) => [at + x, low + y]);
  if (sharp) return pointed(at, half, low, top - low - half * Math.sqrt(3));
  const spring = round ? top - half : top,
    arc: Point[] = round
      ? Array.from({ length: ARC - 1 }, (_, k): Point => {
          const a = (Math.PI * (k + 1)) / ARC;
          return [at + half * Math.cos(a), spring + half * Math.sin(a)];
        })
      : [];
  return [[at - half, low], [at + half, low], [at + half, spring], ...arc, [at - half, spring]];
};
const cross = (a: Point, b: Point): Point => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
};

export class Mason extends Shell {
  readonly emitters: Emitter[] = [];
  seats?: (as: string, setting: Setting, row: { width: number; depth: number; seatHeight: number }) => boolean;
  emit([x, y]: Point, up: number, surface?: Emitter["surface"]): void {
    this.emitters.push({ at: [x, up, -y], surface });
  }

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
  beam([ax, ay, az]: Spot, [bx, by, bz]: Spot, thick: number, tint: Tint) {
    const far = Math.hypot(bx - ax, by - ay) || 0.01,
      tall = Math.min(thick * 3, (thick * Math.hypot(far, bz - az)) / far);
    this.box([ax, ay, bx, by], az - tall / 2, az + tall / 2, thick, tint, 0, 1, bz - az);
  }
  block([x, y]: Point, turn: number, [a0, a1]: Point, [b0, b1]: Point, [low, high]: Point, tint: Tint) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      at = (a: number, b: number): Point => [x + c * a - s * b, y + s * a + c * b],
      mid = (b0 + b1) / 2;
    this.box([...at(a0, mid), ...at(a1, mid)], low, high, b1 - b0, tint);
  }
}
