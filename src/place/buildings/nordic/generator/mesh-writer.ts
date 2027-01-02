import { ShapeUtils, Vector2 } from "three";
import { chance } from "../../../../base/core/hash-noise.ts";
import { beveled } from "./bevel.ts";
import type { Colour, Slot } from "./material-slots.ts";
import { GRAINED, PLANKS } from "./material-slots.ts";

export type Point = readonly [x: number, y: number, z: number];
export type Spot = readonly [u: number, y: number];
export type Frame = { at: Point; u: Point; out: Point };
export type Turn = { sin: number; cos: number };
export type Stuff = Slot | `mark_${string}`;
type Part = { at: number[]; normal: number[]; tangent: number[]; uv: number[]; tint: number[]; index: number[] };
export const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Point): Point => {
  const size = Math.hypot(...a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};
export const KIT: Frame = { at: [0, 0, 0], u: [-1, 0, 0], out: [0, 0, -1] };
export const inFrame = ({ at, u: across, out: away }: Frame, u: number, y: number, out: number): Point => [
  at[0] + across[0] * u + away[0] * out,
  at[1] + y,
  at[2] + across[2] * u + away[2] * out,
];
const times = ([x, y, z]: Point, by: number): Point => [x * by, y * by, z * by];
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const edgeOn = (frame: Frame, u: number, way: 1 | -1): Frame => ({
  at: inFrame(frame, u, 0, 0),
  u: times(frame.out, -way),
  out: times(frame.u, way),
});
export const behind = (frame: Frame, out: number): Frame => ({
  at: inFrame(frame, 0, 0, out),
  u: times(frame.u, -1),
  out: times(frame.out, -1),
});
const facing = (a: Point, b: Point, c: Point) => cross(sub(b, a), sub(c, a));
const grainOf = (frame: Frame, span: Spot[]): Point => {
  const long = span.map(([from, to]) => Math.abs(to - from));
  return [frame.u, [0, 1, 0] as Point, frame.out][long.indexOf(Math.max(...long))];
};
function normalOf(corners: Point[], index: number[]): Point {
  let sum: Point = [0, 0, 0];
  for (let k = 0; k < index.length; k += 3) {
    const more = facing(corners[index[k]], corners[index[k + 1]], corners[index[k + 2]]);
    sum = [sum[0] + more[0], sum[1] + more[1], sum[2] + more[2]];
  }
  return unit(sum);
}
function axesOf(normal: Point): [across: Point, up: Point] {
  const across: Point = Math.abs(normal[1]) > 0.999 ? [1, 0, 0] : unit([normal[2], 0, -normal[0]]);
  return [across, cross(normal, across)];
}
const [WORN, SOUND] = [0.004, 0.04];
const SPLIT = 0.002;
function grained(corners: Point[], flat: Point, wish: Point = longest(corners)): { along: Point; uv: Spot[] } {
  const middle = times(corners.reduce(plus), 1 / corners.length);
  const long = Math.abs(dot(unit(wish), flat)) > 0.8 ? longest(corners) : wish;
  const along = unit(sub(long, times(flat, dot(flat, long))));
  const over = cross(flat, along);
  const [shift, lift] = [chance(middle[0], middle[1], middle[2], 2), chance(middle[0], middle[1], middle[2], 4)];
  return { along, uv: corners.map((at): Spot => [dot(at, along) + shift, lift - dot(at, over)]) };
}
function longest(corners: Point[]): Point {
  const edges = corners.map((at, k) => sub(corners[(k + 1) % corners.length], at));
  return edges.reduce((most, edge) => (dot(edge, edge) > dot(most, most) ? edge : most));
}
function boarded(
  { seams, tile }: (typeof PLANKS)[string],
  corners: Point[],
  flat: Point,
  wish: Point = longest(corners),
): { along: Point; uv: Spot[] } {
  const middle = times(corners.reduce(plus), 1 / corners.length);
  const long = Math.abs(dot(unit(wish), flat)) > 0.8 ? longest(corners) : wish;
  const along = times(
    unit(sub(long, times(flat, dot(flat, long)))),
    chance(middle[0], middle[1], middle[2], 3) < 0.5 ? 1 : -1,
  );
  const over = cross(flat, along);
  const down = corners.map((at) => -dot(at, over));
  const low = Math.min(...down);
  const pick = Math.floor(chance(middle[0], middle[1], middle[2], 0) * seams.length);
  const spare = (seams[pick + 1] ?? seams[0] + tile) - seams[pick] - (Math.max(...down) - low);
  const rim = Math.min(WORN, spare / 2);
  const beside = chance(middle[0], middle[1], middle[2], 1) < 0.4 ? rim : Math.max(rim, Math.min(SOUND, spare - WORN));
  const shift = chance(middle[0], middle[1], middle[2], 2) * tile;
  return { along, uv: corners.map((at, k): Spot => [dot(at, along) + shift, seams[pick] + beside + down[k] - low]) };
}
export type Paint = Colour | readonly Colour[];
const isOne = (tint: Paint): tint is Colour => typeof tint[0] === "number";
function lengths(steps: number, spot: (step: number) => Point) {
  const sums = [0];
  for (let k = 0; k < steps; k++) sums.push(sums[k] + Math.hypot(...sub(spot(k + 1), spot(k))));
  return sums;
}
export class Mesh {
  readonly parts = new Map<Stuff, Part>();

  private part(slot: Stuff): Part {
    const known = this.parts.get(slot);
    if (known) return known;
    const made: Part = { at: [], normal: [], tangent: [], uv: [], tint: [], index: [] };
    this.parts.set(slot, made);
    return made;
  }

  get triangles() {
    let sum = 0;
    for (const { index } of this.parts.values()) sum += index.length / 3;
    return sum;
  }

  surface(slot: Stuff, tint: Paint, corners: Point[], index: number[], uv?: Spot[], grain?: Point, whole = false) {
    const flat = normalOf(corners, index);
    if (!flat.some((v) => v)) return;
    const part = this.part(slot);
    const first = part.at.length / 3;
    const [across, up] = axesOf(flat);
    const planks = PLANKS[slot];
    const lined = GRAINED.has(slot) && !whole ? grained(corners, flat, grain) : undefined;
    const board = lined ?? (uv || !planks ? undefined : boarded(planks, corners, flat, grain));
    const [along, spots] = [board?.along ?? across, board?.uv ?? uv];
    corners.forEach((corner, k) => {
      part.at.push(...corner);
      part.normal.push(...flat);
      part.tangent.push(...along, 1);
      part.uv.push(...(spots?.[k] ?? [dot(corner, across), -dot(corner, up)]));
      part.tint.push(...(isOne(tint) ? tint : tint[k]), 1);
    });
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = index.slice(k, k + 3);
      if (Math.hypot(...facing(corners[a], corners[b], corners[c])) > 1e-9)
        part.index.push(first + a, first + b, first + c);
    }
  }

  face(slot: Stuff, tint: Paint, corners: Point[], uv?: Spot[], grain?: Point, whole = false) {
    const index = [];
    for (let k = 1; k < corners.length - 1; k++) index.push(0, k, k + 1);
    this.surface(slot, tint, corners, index, uv, grain, whole);
  }

  quad(slot: Stuff, tint: Colour, frame: Frame, a: Point, b: Point, c: Point, d: Point, grain?: Point) {
    const corners = [a, b, c, d].map((spot) => inFrame(frame, ...spot));
    this.face(slot, tint, corners, undefined, grain);
  }

  box(slot: Stuff, tint: Colour, frame: Frame, u: Spot, y: Spot, out: Spot, faces = "frltd") {
    const [u0, u1] = u;
    const [y0, y1] = y;
    const [o0, o1] = out;
    const grain = grainOf(frame, [u, y, out]);
    const put = (a: Point, b: Point, c: Point, d: Point) => this.quad(slot, tint, frame, a, b, c, d, grain);
    const small = Math.min(u1 - u0, y1 - y0, o1 - o0);
    const bevel =
      (slot === "cut_stone" || slot === "granite" || slot === "wet_granite") &&
      small >= 0.05 &&
      new Set(faces).size > 1;
    if (bevel) {
      const cut = Math.min(0.012, 0.15 * small);
      for (const poly of beveled(u, y, out, faces, cut)) {
        if (poly.length === 4) put(poly[0], poly[1], poly[2], poly[3]);
        else
          this.face(
            slot,
            tint,
            poly.map((p) => inFrame(frame, p[0], p[1], p[2])),
            undefined,
            grain,
          );
      }
      return;
    }
    if (faces.includes("f")) put([u0, y0, o1], [u1, y0, o1], [u1, y1, o1], [u0, y1, o1]);
    if (faces.includes("b")) put([u1, y0, o0], [u0, y0, o0], [u0, y1, o0], [u1, y1, o0]);
    if (faces.includes("r")) put([u1, y0, o1], [u1, y0, o0], [u1, y1, o0], [u1, y1, o1]);
    if (faces.includes("l")) put([u0, y0, o0], [u0, y0, o1], [u0, y1, o1], [u0, y1, o0]);
    if (faces.includes("t")) put([u0, y1, o1], [u1, y1, o1], [u1, y1, o0], [u0, y1, o0]);
    if (faces.includes("d")) put([u0, y0, o0], [u1, y0, o0], [u1, y0, o1], [u0, y0, o1]);
  }

  plate(slot: Stuff, tint: Colour, outline: Spot[], holes: Spot[][], to: (spot: Spot) => Point, uv?: Spot[]) {
    const flat = (ring: Spot[]) => ring.map(([u, y]) => new Vector2(u, y));
    const index = ShapeUtils.triangulateShape(flat(outline), holes.map(flat)).flat();
    this.surface(slot, tint, [outline, ...holes].flat().map(to), index, uv);
  }

  sheet(slot: Slot, tint: Colour, frame: Frame, outline: Spot[], holes: Spot[][]) {
    const uv = slot in PLANKS ? undefined : [outline, ...holes].flat().map(([u, y]): Spot => [u, -y]);
    this.plate(slot, tint, outline, holes, ([u, y]) => inFrame(frame, u, y, 0), uv);
  }

  extrude(
    slot: Slot,
    tint: Colour,
    frame: Frame,
    profile: Spot[],
    [u0, u1]: Spot,
    caps = "lr",
    [m0, m1]: Spot = [0, 0],
  ) {
    for (const [k, [o0, y0]] of profile.slice(0, -1).entries()) {
      const [o1, y1] = profile[k + 1];
      this.quad(
        slot,
        tint,
        frame,
        [u0 - m0 * o0, y0, o0],
        [u1 + m1 * o0, y0, o0],
        [u1 + m1 * o1, y1, o1],
        [u0 - m0 * o1, y1, o1],
        frame.u,
      );
    }
    if (caps.includes("l")) this.cap(slot, tint, frame, profile, u0, -1);
    if (caps.includes("r")) this.cap(slot, tint, frame, profile, u1, 1);
  }

  cap(slot: Slot, tint: Colour, frame: Frame, profile: Spot[], u: number, way: 1 | -1) {
    const seen = way < 0 ? profile : profile.map(([o, y]): Spot => [-o, y]).toReversed();
    this.sheet(slot, tint, edgeOn(frame, u, way), seen, []);
  }

  block(slot: Slot, tint: Colour, frame: Frame, u: Spot, y: Spot, out: Spot, edge = 0.004) {
    const span = [u, y, out];
    const c = Math.min(edge, ...span.map(([from, to]) => (to - from) * 0.45));
    const corner = (sides: readonly number[], flush: number): Point => {
      const [p, q, r] = span.map((range, axis) => range[sides[axis]] + (axis === flush ? 0 : sides[axis] ? -c : c));
      return inFrame(frame, p, q, r);
    };
    const middle = inFrame(frame, (u[0] + u[1]) / 2, (y[0] + y[1]) / 2, (out[0] + out[1]) / 2);
    const grain = grainOf(frame, span);
    const show = (corners: Point[]) => {
      const away = facing(corners[0], corners[1], corners[2]);
      const seen = dot(away, sub(corners[0], middle)) > 0 ? corners : corners.toReversed();
      this.face(slot, tint, seen, undefined, grain);
    };
    const at = (axis: number, side: number, a = 0, b = 0) => {
      const sides = [0, 0, 0];
      sides[axis] = side;
      sides[(axis + 1) % 3] = a;
      sides[(axis + 2) % 3] = b;
      return sides;
    };
    for (const axis of [0, 1, 2]) {
      const [next, last] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const side of [0, 1]) {
        show(
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ].map(([a, b]) => corner(at(axis, side, a, b), axis)),
        );
        for (const other of [0, 1]) {
          const ends = [0, 1].map((end) => at(axis, end, side, other));
          show([corner(ends[0], next), corner(ends[1], next), corner(ends[1], last), corner(ends[0], last)]);
          const tip = at(axis, 0, side, other);
          if (axis === 0)
            for (const end of [0, 1]) show([0, 1, 2].map((flush) => corner([end, tip[1], tip[2]], flush)));
        }
      }
    }
  }

  tube(slot: Slot, tint: Colour, frame: Frame, path: Point[], radius: number | number[], sides = 8, open = false) {
    const line = path.map(([u, y, out]) => inFrame(frame, u, y, out));
    const wide = (k: number) => (typeof radius === "number" ? radius : radius[k]);
    let side: Point = [0, 0, 0];
    const rings = line.map((spot, k) => {
      const along = unit(sub(line[Math.min(k + 1, line.length - 1)], line[Math.max(k - 1, 0)]));
      const kept = sub(side, times(along, dot(side, along)));
      const start: Point = Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      side = unit(Math.hypot(...kept) > 0.1 ? kept : sub(start, times(along, dot(start, along))));
      const up = cross(along, side);
      return Array.from({ length: sides }, (_, n): Point => {
        const a = (n / sides) * 2 * Math.PI;
        const [p, q] = [Math.cos(a) * wide(k), Math.sin(a) * wide(k)];
        return [
          spot[0] + side[0] * p + up[0] * q,
          spot[1] + side[1] * p + up[1] * q,
          spot[2] + side[2] * p + up[2] * q,
        ];
      });
    });
    for (const [k, ring] of rings.slice(0, -1).entries())
      for (let n = 0; n < sides; n++) {
        const m = (n + 1) % sides;
        this.face(
          slot,
          tint,
          [ring[n], ring[m], rings[k + 1][m], rings[k + 1][n]],
          undefined,
          sub(line[k + 1], line[k]),
        );
      }
    if (open) return;
    this.face(slot, tint, rings[0].toReversed());
    this.face(slot, tint, rings[rings.length - 1]);
  }

  lathe(slot: Slot, tint: Colour, frame: Frame, [u, y, out]: Point, profile: Spot[], sides = 16, wound?: number) {
    const [cu, cy, cout] = [u, y, out];
    const at = ([r, h]: Spot, n: number) => {
      const a = (n / sides) * 2 * Math.PI;
      return inFrame(frame, cu + Math.cos(a) * r, cy + h, cout - Math.sin(a) * r);
    };
    for (const [k, low] of profile.slice(0, -1).entries()) {
      const high = profile[k + 1];
      const along = (n: number) => ((n / sides) * 2 - 1) * Math.PI * (wound ?? 0);
      for (let n = 0; n < sides; n++) {
        const uv: Spot[] | undefined =
          wound === undefined
            ? undefined
            : [
                [along(n), -low[1]],
                [along(n + 1), -low[1]],
                [along(n + 1), -high[1]],
                [along(n), -high[1]],
              ];
        this.face(
          slot,
          tint,
          [at(low, n), at(low, n + 1), at(high, n + 1), at(high, n)],
          uv,
          undefined,
          wound !== undefined,
        );
      }
    }
  }

  drape(
    slot: Slot,
    tintAt: (column: number, c: number, r: number) => Colour,
    [columns, rows]: readonly [columns: number, rows: number],
    at: (column: number, row: number) => Point,
    thick = 0.004,
  ) {
    const [across, up] = [lengths(columns, (c) => at(c, rows >> 1)), lengths(rows, (r) => at(columns >> 1, r))];
    const [x, , z] = at(0, 0);
    const start = Math.abs(x + z) % 50;
    for (let c = 0; c < columns; c++)
      for (let r = 0; r < rows; r++) {
        const corners = [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)];
        const away = times(unit(facing(corners[0], corners[1], corners[2])), -thick);
        const under = corners.map(([x, y, z]): Point => [x + away[0], y + away[1], z + away[2]]);
        const uv = [
          [c, r],
          [c + 1, r],
          [c + 1, r + 1],
          [c, r + 1],
        ].map(([p, q]): Spot => [start + across[p], -up[q]]);
        const tint = [tintAt(c, c, r), tintAt(c, c + 1, r), tintAt(c, c + 1, r + 1), tintAt(c, c, r + 1)];
        this.face(slot, tint, corners, uv);
        this.face(slot, tint.toReversed(), under.toReversed(), uv.toReversed());
      }
  }

  toward(slot: Slot, tint: Colour, corners: Point[], seen: Point) {
    const shown = dot(facing(corners[0], corners[1], corners[2]), seen) > 0;
    this.face(slot, tint, shown ? corners : corners.toReversed());
  }

  saddle(slot: Slot, tint: Colour, line: [Point, Point], falls: [Point, Point], wide = 0.15, lift = 0.022) {
    const along = unit(sub(line[1], line[0]));
    const both = unit(plus(falls[0], falls[1]));
    const crest = line.map((p) => plus(p, times(both, lift / dot(both, falls[0]))));
    for (const [k, normal] of falls.entries()) {
      const across = cross(normal, along);
      const down = times(across, dot(across, falls[1 - k]) > 0 ? -1 : 1);
      const edge = line.map((p) => plus(p, plus(times(down, wide), times(normal, lift))));
      const foot = edge.map((p) => plus(p, times(normal, -lift)));
      this.toward(slot, tint, [crest[0], crest[1], edge[1], edge[0]], normal);
      this.toward(slot, tint, [edge[0], edge[1], foot[1], foot[0]], down);
    }
  }

  bar(slot: Slot, tint: Colour, [from, to]: [Point, Point], normal: Point, [wide, high]: Spot) {
    const along = unit(sub(to, from));
    const aside = times(cross(normal, along), wide / 2);
    const at = (end: Point, way: number, top: number) => plus(end, plus(times(aside, way), times(normal, top * high)));
    this.toward(slot, tint, [at(from, -1, 1), at(to, -1, 1), at(to, 1, 1), at(from, 1, 1)], normal);
    for (const way of [-1, 1])
      this.toward(slot, tint, [at(from, way, 0), at(to, way, 0), at(to, way, 1), at(from, way, 1)], times(aside, way));
    for (const [end, way] of [
      [from, -1],
      [to, 1],
    ] as const)
      this.toward(slot, tint, [at(end, -1, 0), at(end, 1, 0), at(end, 1, 1), at(end, -1, 1)], times(along, way));
  }

  smoothed(degrees = 42, kept: Stuff[] = []): this {
    const least = Math.cos((degrees * Math.PI) / 180);
    for (const [slot, part] of this.parts) {
      if (kept.includes(slot)) continue;
      const { at, normal, tangent, index } = part;
      const spot = (k: number): Point => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]];
      const key = (k: number) =>
        spot(k)
          .map((v) => Math.round(v * 5000))
          .join();
      const around = new Map<string, { area: Point; way: Point }[]>();
      for (let k = 0; k < index.length; k += 3) {
        const area = facing(spot(index[k]), spot(index[k + 1]), spot(index[k + 2]));
        const face = { area, way: unit(area) };
        for (const corner of index.slice(k, k + 3)) {
          const list = around.get(key(corner));
          if (list) list.push(face);
          else around.set(key(corner), [face]);
        }
      }
      const flat = normal.slice();
      for (let k = 0; k < at.length / 3; k++) {
        const own: Point = [flat[k * 3], flat[k * 3 + 1], flat[k * 3 + 2]];
        let sum: Point = [0, 0, 0];
        for (const { area, way } of around.get(key(k)) ?? [])
          if (dot(way, own) >= least) sum = [sum[0] + area[0], sum[1] + area[1], sum[2] + area[2]];
        const made = Math.hypot(...sum) > 0 ? unit(sum) : own;
        const grain: Point = [tangent[k * 4], tangent[k * 4 + 1], tangent[k * 4 + 2]];
        const along = unit(sub(grain, times(made, dot(grain, made))));
        made.forEach((v, n) => {
          normal[k * 3 + n] = v;
          tangent[k * 4 + n] = along[n];
        });
      }
    }
    return this;
  }

  only(wanted: (slot: Stuff) => boolean): Mesh {
    const out = new Mesh();
    for (const [slot, part] of this.parts) if (wanted(slot)) out.parts.set(slot, part);
    return out;
  }

  swapped(from: Stuff, to: Stuff): Mesh {
    const out = new Mesh();
    for (const [slot, part] of this.parts) out.parts.set(slot === from ? to : slot, part);
    return out;
  }

  add(other: Mesh, by: Point) {
    for (const [slot, part] of other.parts) {
      const mine = this.part(slot);
      const first = mine.at.length / 3;
      for (const [k, v] of part.at.entries()) mine.at.push(v + by[k % 3]);
      for (const name of ["normal", "tangent", "uv", "tint"] as const) for (const v of part[name]) mine[name].push(v);
      for (const k of part.index) mine.index.push(first + k);
    }
  }

  sliced(heights: number[], whole: Set<Stuff>): Mesh {
    const out = new Mesh();
    for (const [slot, part] of this.parts) {
      if (whole.has(slot)) {
        out.parts.set(slot, part);
        continue;
      }
      const lists = [part.at, part.normal, part.tangent, part.uv, part.tint].map((list) => [...list]);
      const [at, normal, tangent, uv, tint] = lists;
      let index = part.index;
      for (const high of heights) {
        const known = new Map<string, number>();
        const over = (k: number) => at[k * 3 + 1] - high;
        const between = (a: number, b: number) => {
          const name = a < b ? `${a} ${b}` : `${b} ${a}`;
          const old = known.get(name);
          if (old !== undefined) return old;
          const [made, share] = [at.length / 3, over(a) / (over(a) - over(b))];
          for (const [list, wide] of [
            [at, 3],
            [normal, 3],
            [tangent, 4],
            [uv, 2],
            [tint, 4],
          ] as const)
            for (let n = 0; n < wide; n++) list.push(list[a * wide + n] * (1 - share) + list[b * wide + n] * share);
          for (const [list, wide] of [
            [normal, 3],
            [tangent, 4],
          ] as const) {
            const way = unit([list[made * wide], list[made * wide + 1], list[made * wide + 2]]);
            for (const [n, v] of way.entries()) list[made * wide + n] = v;
          }
          known.set(name, made);
          return made;
        };
        const next: number[] = [];
        for (let k = 0; k < index.length; k += 3) {
          const three = index.slice(k, k + 3);
          const alone = [0, 1, 2].find((n) => {
            const [a, b, c] = [0, 1, 2].map((m) => over(three[(n + m) % 3]));
            return (a > SPLIT && b < -SPLIT && c < -SPLIT) || (a < -SPLIT && b > SPLIT && c > SPLIT);
          });
          if (alone === undefined) {
            next.push(...three);
            continue;
          }
          const [a, b, c] = [0, 1, 2].map((m) => three[(alone + m) % 3]);
          const [p, q] = [between(a, b), between(a, c)];
          next.push(a, p, q, p, b, c, p, c, q);
        }
        index = next;
      }
      out.parts.set(slot, { at, normal, tangent, uv, tint, index });
    }
    return out;
  }

  turned({ sin, cos }: Turn): Mesh {
    const out = new Mesh();
    const spin = (list: number[], wide: number) =>
      list.map((v, k) => {
        const n = k % wide;
        if (n === 0) return v * cos - list[k + 2] * sin;
        return n === 2 ? list[k - 2] * sin + v * cos : v;
      });
    for (const [slot, part] of this.parts)
      out.parts.set(slot, {
        ...part,
        at: spin(part.at, 3),
        normal: spin(part.normal, 3),
        tangent: spin(part.tangent, 4),
      });
    return out;
  }
}
