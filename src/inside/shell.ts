import * as THREE from "three";
import type { Plate, Point, Segment } from "./plan";

export type Spot = [x: number, y: number, z: number];
export type Tint = [r: number, g: number, b: number];
/** So many numbers or corners are copied or reckoned in one piece of work. */
const SLICE = 12_000;
const copied = function* (list: readonly number[], size: number): Generator<"more", THREE.BufferAttribute> {
  const out = new Float32Array(list.length);
  for (let k = 0; k < list.length; k += SLICE) {
    for (let j = k, end = Math.min(list.length, k + SLICE); j < end; j += 1) out[j] = list[j];
    yield "more";
  }
  return new THREE.BufferAttribute(out, size);
};
/** What `computeVertexNormals` of three does, with pauses, which that one does not have. */
const normals = function* (
  { array: at }: THREE.BufferAttribute,
  index: ArrayLike<number>,
): Generator<"more", THREE.BufferAttribute> {
  const out = new Float32Array(at.length);
  for (let k = 0; k < index.length; k += SLICE / 4) {
    for (let j = k, end = Math.min(index.length, k + SLICE / 4); j < end; j += 3) {
      const a = index[j] * 3,
        b = index[j + 1] * 3,
        c = index[j + 2] * 3,
        ux = at[c] - at[b],
        uy = at[c + 1] - at[b + 1],
        uz = at[c + 2] - at[b + 2],
        vx = at[a] - at[b],
        vy = at[a + 1] - at[b + 1],
        vz = at[a + 2] - at[b + 2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      for (const o of [a, b, c]) {
        out[o] += x;
        out[o + 1] += y;
        out[o + 2] += z;
      }
    }
    yield "more";
  }
  for (let k = 0; k < out.length; k += SLICE) {
    for (let j = k, end = Math.min(out.length, k + SLICE); j < end; j += 3) {
      const l = 1 / (Math.sqrt(out[j] * out[j] + out[j + 1] * out[j + 1] + out[j + 2] * out[j + 2]) || 1);
      out[j] *= l;
      out[j + 1] *= l;
      out[j + 2] *= l;
    }
    yield "more";
  }
  return new THREE.BufferAttribute(out, 3);
};
export class Shell {
  at: number[] = [];
  uv: number[] = [];
  ink: number[] = [];
  index: number[] = [];
  quad(p: [Spot, Spot, Spot, Spot], uv: [number, number][], tint: Tint, shade = [1, 1, 1, 1]) {
    const o = this.at.length / 3;
    p.forEach(([x, y, z], k) => {
      this.at.push(x, z, -y);
      this.uv.push(...uv[k]);
      this.ink.push(tint[0] * shade[k], tint[1] * shade[k], tint[2] * shade[k]);
    });
    this.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  wall([ax, ay, bx, by]: Segment, z0: number, z1: number, tint: Tint, soft = true) {
    const l = Math.hypot(bx - ax, by - ay),
      rows = soft && z1 - z0 > 1.6 ? [z0, z0 + 0.5, z1 - 0.6, z1] : [z0, z1],
      dim = soft ? (z1 - z0 > 1.6 ? [0.62, 0.95, 1, 0.8] : [0.9, 0.9]) : [1, 1];
    for (let k = 1; k < rows.length; k += 1)
      this.quad(
        [
          [ax, ay, rows[k - 1]],
          [bx, by, rows[k - 1]],
          [bx, by, rows[k]],
          [ax, ay, rows[k]],
        ],
        [
          [0, rows[k - 1]],
          [l, rows[k - 1]],
          [l, rows[k]],
          [0, rows[k]],
        ],
        tint,
        [dim[k - 1], dim[k - 1], dim[k], dim[k]],
      );
  }
  plate(p: Plate, z: number, up: boolean, tint: Tint, scale = 1, turn = 0) {
    const v = (r: Point[]) => r.map(([x, y]) => new THREE.Vector2(x, y)),
      outer = v(p.outer),
      holes = p.holes.map(v),
      o = this.at.length / 3,
      c = Math.cos(turn),
      s = Math.sin(turn);
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
    for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
    const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
    for (const q of [outer, ...holes].flat()) {
      this.at.push(q.x, z, -q.y);
      this.uv.push((q.x * c + q.y * s) * scale, (q.y * c - q.x * s) * scale);
      this.ink.push(...tint);
    }
    for (const [a, b, c] of faces) this.index.push(...(up ? [o + a, o + b, o + c] : [o + a, o + c, o + b]));
  }
  box([ax, ay, bx, by]: Segment, z0: number, z1: number, thick: number, tint: Tint, from = 0, to = 1, lift = 0) {
    const dx = bx - ax,
      dy = by - ay,
      l = Math.hypot(dx, dy) || 1,
      nx = ((dy / l) * thick) / 2,
      ny = ((-dx / l) * thick) / 2,
      a: Point = [ax + dx * from, ay + dy * from],
      b: Point = [ax + dx * to, ay + dy * to],
      none: [number, number][] = [
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ];
    const c = (p: Point, s: number, z: number, more = 0): Spot => [p[0] + nx * s, p[1] + ny * s, z + more];
    this.quad([c(a, 1, z0), c(b, 1, z0, lift), c(b, 1, z1, lift), c(a, 1, z1)], none, tint);
    this.quad([c(b, -1, z0, lift), c(a, -1, z0), c(a, -1, z1), c(b, -1, z1, lift)], none, tint);
    this.quad([c(a, 1, z1), c(b, 1, z1, lift), c(b, -1, z1, lift), c(a, -1, z1)], none, tint);
    this.quad([c(a, -1, z0), c(b, -1, z0, lift), c(b, 1, z0, lift), c(a, 1, z0)], none, tint);
    this.quad([c(a, -1, z0), c(a, 1, z0), c(a, 1, z1), c(a, -1, z1)], none, tint);
    this.quad([c(b, 1, z0, lift), c(b, -1, z0, lift), c(b, -1, z1, lift), c(b, 1, z1, lift)], none, tint);
  }
  get empty() {
    return this.index.length === 0;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.ink, 3));
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
  /** The same as `geometry`, but it pauses. */
  *shape(): Generator<"more", THREE.BufferGeometry> {
    const g = new THREE.BufferGeometry(),
      at = yield* copied(this.at, 3),
      many = this.at.length / 3 > 65535,
      index = new (many ? Uint32Array : Uint16Array)(this.index.length);
    g.setAttribute("position", at);
    g.setAttribute("uv", yield* copied(this.uv, 2));
    g.setAttribute("color", yield* copied(this.ink, 3));
    for (let k = 0; k < index.length; k += SLICE) {
      for (let j = k, end = Math.min(index.length, k + SLICE); j < end; j += 1) index[j] = this.index[j];
      yield "more";
    }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.setAttribute("normal", yield* normals(at, index));
    return g;
  }
  /** The same as `mesh`, but it pauses. */
  *solid(material: THREE.Material, order = 0): Generator<"more", THREE.Mesh> {
    const m = new THREE.Mesh(yield* this.shape(), material);
    m.renderOrder = order;
    return m;
  }
  mesh(material: THREE.Material, order = 0) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.renderOrder = order;
    return m;
  }
}
