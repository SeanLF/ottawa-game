import * as THREE from 'three/webgpu';
import { SURFACES, WINDOWS } from './material.js';

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

export const pairs = (ring) => {
  const out = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    out.push([
      [ring[i], ring[i + 1]],
      [ring[j], ring[j + 1]],
    ]);
  }
  return out;
};

export const grow = (ring, by) => {
  const n = ring.length / 2;
  const out = [];
  for (let i = 0; i < n; i++) {
    const at = (k) => [ring[((i + k + n) % n) * 2], ring[((i + k + n) % n) * 2 + 1]];
    const [p, q, r] = [at(-1), at(0), at(1)];
    const side = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    };
    const [m, k] = [side(p, q), side(q, r)];
    const s = by / Math.max(0.45, 1 + m[0] * k[0] + m[1] * k[1]);
    out.push(q[0] + (m[0] + k[0]) * s, q[1] + (m[1] + k[1]) * s);
  }
  return out;
};

export const polygon = (u, w, radius, sides, phase = 0) => {
  const ring = [];
  for (let i = 0; i < sides; i++) {
    const a = phase + (i / sides) * Math.PI * 2;
    ring.push(u + Math.cos(a) * radius, w + Math.sin(a) * radius);
  }
  return ring;
};

export class Kit {
  position = [];
  normal = [];
  paint = [];
  kind = [];
  bay = [];
  index = [];
  look = [255, 255, 255, 0, 0, 0, 0, 0];
  spin = 1;
  unlit = false;

  /** @param {{ x: number, z: number, turn: number }} at */
  stand(at, seed) {
    this.x = at.x;
    this.z = at.z;
    this.cos = Math.cos(at.turn);
    this.sin = Math.sin(at.turn);
    this.seed = Math.floor(seed * 255);
    return this;
  }

  random() {
    this.spin = (this.spin * 16807) % 2147483647;
    return this.spin / 2147483647;
  }

  pick(list) {
    return list[Math.floor(this.random() * list.length)];
  }

  use(surface, hex, opening = 'none', w = 0, h = 0) {
    const c = Number.parseInt(hex.slice(1), 16);
    this.look = [
      c >> 16,
      (c >> 8) & 255,
      c & 255,
      this.seed,
      SURFACES.indexOf(surface) * 16,
      WINDOWS.indexOf(opening) * 32,
      w * 255,
      h * 255,
    ];
    return this;
  }

  corner(p, n, uv = [0, 0]) {
    const { cos, sin } = this;
    this.position.push(this.x + p[0] * cos + p[2] * sin, p[1], this.z - p[0] * sin + p[2] * cos);
    this.normal.push((n[0] * cos + n[2] * sin) * 127, n[1] * 127, (n[2] * cos - n[0] * sin) * 127, 0);
    this.paint.push(this.look[0], this.look[1], this.look[2], this.look[3]);
    this.kind.push(this.look[4], this.look[5], this.look[6], this.look[7]);
    this.bay.push(...uv);
    return this.position.length / 3 - 1;
  }

  quad(a, b, c, d, uv, n = unit(cross(minus(b, a), minus(c, a)))) {
    const [i, j, k, l] = [a, b, c, d].map((p, m) => this.corner(p, n, uv?.[m]));
    this.index.push(i, j, k, i, k, l);
  }

  triangle(a, b, c) {
    const n = unit(cross(minus(b, a), minus(c, a)));
    this.index.push(this.corner(a, n), this.corner(b, n), this.corner(c, n));
  }

  mesh({ points, faces }) {
    const at = (i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
    for (let i = 0; i < faces.length; i += 3) this.triangle(at(faces[i]), at(faces[i + 1]), at(faces[i + 2]));
  }

  wall(a, b, low, high, bays = 0, storeys = 1) {
    const from = Math.floor(this.random() * 60) - (this.unlit ? 90 : 0);
    const base = Math.floor(this.random() * 60);
    this.quad(
      [a[0], low, a[1]],
      [a[0], high, a[1]],
      [b[0], high, b[1]],
      [b[0], low, b[1]],
      [
        [from + bays, base],
        [from + bays, base + storeys],
        [from, base + storeys],
        [from, base],
      ],
    );
  }

  walls(ring, low, high) {
    for (const [a, b] of pairs(ring)) this.wall(a, b, low, high);
  }

  lid(ring, y) {
    const shape = [];
    for (let i = 0; i < ring.length; i += 2) shape.push(new THREE.Vector2(ring[i], ring[i + 1]));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape, [])) {
      const at = (m) => [shape[m].x, y, shape[m].y];
      const up = cross(minus(at(j), at(i)), minus(at(k), at(i)))[1] > 0;
      this.triangle(at(i), at(up ? j : k), at(up ? k : j));
    }
  }

  band(ring, low, high, out) {
    const outer = grow(ring, out);
    this.walls(outer, low, high);
    const [inside, outside] = [pairs(ring), pairs(outer)];
    inside.forEach(([a, b], i) => {
      const [c, d] = outside[i];
      this.quad([a[0], high, a[1]], [b[0], high, b[1]], [d[0], high, d[1]], [c[0], high, c[1]]);
      if (out > 0.3) this.quad([a[0], low, a[1]], [c[0], low, c[1]], [d[0], low, d[1]], [b[0], low, b[1]]);
    });
  }

  block(ring, low, high) {
    this.walls(ring, low, high);
    this.lid(ring, high);
  }

  box(u, w, l, d, low, high, along = [1, 0]) {
    const [cu, cw] = along;
    const at = (s, t) => [u + (cu * l * s - cw * d * t) / 2, w + (cw * l * s + cu * d * t) / 2];
    this.block([...at(-1, -1), ...at(1, -1), ...at(1, 1), ...at(-1, 1)], low, high);
  }

  pier(u, w, l, d, low, high, [cu, cw]) {
    const at = (s, t) => [u + (cu * l * s + cw * d * t) / 2, w + (cw * l * s - cu * d * t) / 2];
    const [a, b, c, e] = [at(-1, -1), at(-1, 1), at(1, 1), at(1, -1)];
    this.wall(a, b, low, high);
    this.wall(b, c, low, high);
    this.wall(c, e, low, high);
    this.quad([a[0], high, a[1]], [e[0], high, e[1]], [c[0], high, c[1]], [b[0], high, b[1]]);
  }

  lathe(u, w, profile, sides, phase = 0, { smooth = sides > 8, bays = 0, storeys = 1 } = {}) {
    for (let i = 0; i < sides; i++) {
      const a = phase + (i / sides) * Math.PI * 2;
      const b = phase + ((i + 1) / sides) * Math.PI * 2;
      for (let k = 0; k + 1 < profile.length; k++) {
        const [r0, y0] = profile[k];
        const [r1, y1] = profile[k + 1];
        const at = (r, t, y) => [u + Math.cos(t) * r, y, w + Math.sin(t) * r];
        const slope = unit([y1 - y0, r0 - r1]);
        const n = (t) => [Math.cos(t) * slope[0], slope[1], Math.sin(t) * slope[0]];
        const flat = n((a + b) / 2);
        const first = i * 7 - (this.unlit ? 300 : 0);
        const uv = [
          [first + bays, 0],
          [first + bays, storeys],
          [first, storeys],
          [first, 0],
        ];
        const ids = [
          this.corner(at(r0, a, y0), smooth ? n(a) : flat, uv[0]),
          this.corner(at(r1, a, y1), smooth ? n(a) : flat, uv[1]),
          this.corner(at(r1, b, y1), smooth ? n(b) : flat, uv[2]),
          this.corner(at(r0, b, y0), smooth ? n(b) : flat, uv[3]),
        ];
        if (r1 > 0.001) this.index.push(ids[0], ids[1], ids[2]);
        if (r0 > 0.001) this.index.push(ids[0], ids[2], ids[3]);
      }
    }
  }

  tube(points, radius, sides = 5) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [p, q] = [points[i], points[i + 1]];
      const [r, s] = Array.isArray(radius) ? [radius[i], radius[i + 1]] : [radius, radius];
      const d = unit(minus(q, p));
      const e = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const f = cross(d, e);
      const round = (t) => e.map((v, k) => v * Math.cos(t) + f[k] * Math.sin(t));
      for (let k = 0; k < sides; k++) {
        const [m, n] = [round((k / sides) * 6.2832), round(((k + 1) / sides) * 6.2832)];
        const at = (o, v, w) => o.map((c, j) => c + v[j] * w);
        const ids = [
          this.corner(at(p, m, r), m),
          this.corner(at(p, n, r), n),
          this.corner(at(q, n, s), n),
          this.corner(at(q, m, s), m),
        ];
        this.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.normal), 4, true));
    g.setAttribute('bay', new THREE.Float32BufferAttribute(this.bay, 2));
    g.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(this.paint), 4, true));
    g.setAttribute('kind', new THREE.BufferAttribute(new Uint8Array(this.kind), 4, true));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}
