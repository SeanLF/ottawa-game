import * as THREE from 'three/webgpu';
import { bridgeRise } from '../core/geom.js';
import { chance } from '../core/lots.js';

const STONE = '#a99c86';
const PALE = '#c4b89f';
const TIMBER = '#b27c46';
const DARK_TIMBER = '#8a5a30';
const RED = '#b23a26';
const RUST = '#7a4634';
const HIGH = -3;
const GAP = -0.5;
const PIECE = 6;

class Frame {
  position = [];
  colour = [];
  index = [];
  ink = new THREE.Color();

  quad(a, b, c, d, hex) {
    const o = this.position.length / 3;
    this.position.push(...a, ...b, ...c, ...d);
    this.ink.set(hex);
    for (let i = 0; i < 4; i++) this.colour.push(this.ink.r, this.ink.g, this.ink.b);
    this.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  beam(a, b, half, hex, tall = half) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(d[0], d[2]);
    const l = Math.hypot(...d) || 1;
    const side = flat < 0.01 ? [1, 0, 0] : [-d[2] / flat, 0, d[0] / flat];
    const up = [(-side[2] * d[1]) / l, (side[2] * d[0] - side[0] * d[2]) / l, (side[0] * d[1]) / l];
    const at = (p, i, j) => p.map((v, k) => v + side[k] * half * i + up[k] * tall * j);
    const rim = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ];
    rim.forEach((m, i) => {
      const n = rim[(i + 1) % 4];
      this.quad(at(a, ...m), at(b, ...m), at(b, ...n), at(a, ...n), hex);
    });
  }
  shaft(top, low, along, wide, thick, hex) {
    const [ux, uz] = along;
    const ring = (y, k) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [
        top[0] + (ux * thick * i - uz * wide * j) * k,
        y,
        top[2] + (uz * thick * i + ux * wide * j) * k,
      ]);
    const [above, below] = [ring(top[1], 1), ring(low, 1.35)];
    above.forEach((p, i) => {
      const n = (i + 1) % 4;
      this.quad(p, above[n], below[n], below[i], hex);
    });
  }

  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3));
    g.setIndex(this.index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }),
    );
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

const spansOf = (length, wish) => Math.max(1, Math.round(length / wish));

function footing(f, land, p, along, wide, thick) {
  const wet = land.waterAt(p[0], p[2]);
  const bed = land.bedAt(p[0], p[2]) - 1;
  if (wet !== undefined && wet < -2) f.shaft([p[0], wet + 1.6, p[2]], bed, along, wide + 0.9, thick + 0.9, STONE);
  return bed;
}

function stoneArches(f, land, { at, length, half, along }) {
  const n = spansOf(length, 46);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = at(t, 0, -1.4);
    f.shaft(p, footing(f, land, p, along, half * 0.92, 1.5), along, half * 0.92, 1.5, PALE);
    if (i === n) break;
    const steps = 14;
    const crown = -1.7;
    const spring = -Math.min(15, (length / n) * 0.36);
    const soffit = (u) => spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2));
    for (let k = 0; k < steps; k++) {
      const [a, b] = [k / steps, (k + 1) / steps];
      const [ta, tb] = [(i + a) / n, (i + b) / n];
      for (const s of [half, -half]) {
        f.quad(at(ta, s, -0.6), at(tb, s, -0.6), at(tb, s, soffit(b)), at(ta, s, soffit(a)), STONE);
        f.quad(
          at(ta, s * 1.04, soffit(a) + 0.9),
          at(tb, s * 1.04, soffit(b) + 0.9),
          at(tb, s * 1.04, soffit(b)),
          at(ta, s * 1.04, soffit(a)),
          PALE,
        );
      }
      f.quad(
        at(ta, half, soffit(a)),
        at(tb, half, soffit(b)),
        at(tb, -half, soffit(b)),
        at(ta, -half, soffit(a)),
        '#8f8371',
      );
    }
  }
}

function timberArches(f, land, { at, length, half, along }) {
  const n = spansOf(length, 72);
  for (let i = 0; i <= n; i++) {
    const p = at(i / n, 0, -13);
    const bed = footing(f, land, p, along, half * 0.8, 1.1);
    f.shaft(at(i / n, 0, -1.2), Math.min(bed, p[1] - 0.1), along, half * 0.8, 1.1, STONE);
    if (i === n) break;
    const steps = 12;
    const rib = (u) => -1.6 - 11.4 * (u * 2 - 1) ** 2;
    for (const s of [half * 0.75, 0, -half * 0.75])
      for (let k = 0; k < steps; k++) {
        const [a, b] = [k / steps, (k + 1) / steps];
        f.beam(at((i + a) / n, s, rib(a)), at((i + b) / n, s, rib(b)), 0.34, TIMBER, 0.62);
        if (k) f.beam(at((i + a) / n, s, rib(a)), at((i + a) / n, s, -0.8), 0.16, DARK_TIMBER);
      }
  }
}

function steelArches(f, land, { at, length, half, along }) {
  const n = Math.max(1, Math.round(length / 150) | 1);
  const share = (i) => (i === (n - 1) / 2 ? 1.5 : 1);
  const all = Array.from({ length: n }, (_, i) => share(i)).reduce((a, b) => a + b, 0);
  let from = 0;
  for (let i = 0; i < n; i++) {
    const to = from + share(i) / all;
    const p = at(from, 0, -1.2);
    const bed = footing(f, land, p, along, half, 1.2);
    for (const s of [1, -1])
      f.beam(
        at(from, s * half * 0.9, -1),
        [at(from, s * half * 1.5, 0)[0], bed, at(from, s * half * 1.5, 0)[2]],
        0.8,
        PALE,
      );
    f.beam(at(from, half, -2.2), at(from, -half, -2.2), 0.7, PALE);
    const rise = ((to - from) * length) / 6.2;
    const steps = Math.max(10, Math.round(((to - from) * length) / 9));
    const bow = (u) => -5 + (rise + 5) * (1 - (u * 2 - 1) ** 2);
    for (const s of [half + 0.5, -half - 0.5])
      for (let k = 0; k < steps; k++) {
        const [a, b] = [k / steps, (k + 1) / steps];
        const [ta, tb] = [from + (to - from) * a, from + (to - from) * b];
        f.beam(
          at(ta, s * (1 - 0.12 * Math.sin(Math.PI * a)), bow(a)),
          at(tb, s * (1 - 0.12 * Math.sin(Math.PI * b)), bow(b)),
          0.42,
          RED,
          0.62,
        );
        if (k && bow(a) > 0.5)
          f.beam(at(ta, s, 0), at(ta, s * (1 - 0.12 * Math.sin(Math.PI * a)), bow(a)), 0.07, '#e9e2d2');
      }
    for (let k = 3; k < steps - 2; k += 2) {
      const t = from + ((to - from) * k) / steps;
      const y = bow(k / steps);
      if (y > 6) f.beam(at(t, half * 0.95, y), at(t, -half * 0.95, y), 0.2, RED);
    }
    from = to;
  }
  const end = at(1, 0, -1.2);
  f.shaft(end, land.bedAt(end[0], end[2]) - 1, along, half, 1.2, PALE);
}

function cables(f, land, { at, length, half, along }) {
  const n = Math.max(1, spansOf(length, 190) - (length < 200 ? 0 : 1));
  const tall = Math.min(44, 16 + length * 0.05);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const top = at(t, 0, tall);
    const bed = footing(f, land, at(t, 0, 0), along, half + 1.4, 1.4);
    for (const s of [half + 1.6, -half - 1.6]) {
      f.beam([at(t, s, 0)[0], bed, at(t, s, 0)[2]], at(t, s * 0.92, 0), 0.75, PALE);
      f.beam(at(t, s * 0.92, 0), top, 0.52, '#efe8da');
    }
    f.beam(at(t, half + 1.5, -1.6), at(t, -half - 1.5, -1.6), 0.6, PALE);
    const reach = Math.min(0.5 / (n + 1), 82 / length);
    for (let c = 1; c <= 8; c++)
      for (const g of [-1, 1])
        for (const s of [half, -half]) {
          const u = t + g * reach * (c / 8);
          if (u > 0 && u < 1) f.beam([top[0], top[1] - (8 - c) * 0.9, top[2]], at(u, s, 0.1), 0.06, '#ffffff');
        }
  }
  const legs = spansOf(length, 62);
  for (let i = 1; i < legs; i++) {
    const t = i / legs;
    if (Array.from({ length: n }, (_, k) => (k + 1) / (n + 1)).some((m) => Math.abs(m - t) * length < 60)) continue;
    const p = at(t, 0, -0.9);
    f.shaft(p, footing(f, land, p, along, half * 0.5, 0.6), along, half * 0.5, 0.6, PALE);
  }
}
function truss(f, land, { at, length, half, along }) {
  const n = spansOf(length, 130);
  const panels = n * 12;
  const hump = (t) => 7 + 13 * Math.abs(Math.cos(Math.PI * t * n)) ** 2.4 * (t < 0.02 || t > 0.98 ? 0.3 : 1);
  for (let i = 0; i <= n; i++) {
    const p = at(i / n, 0, -2);
    f.shaft(p, footing(f, land, p, along, half * 0.95, 1.8), along, half * 0.95, 1.8, STONE);
  }
  for (const s of [half + 0.4, -half - 0.4])
    for (let k = 0; k < panels; k++) {
      const [a, b] = [k / panels, (k + 1) / panels];
      const [ya, yb] = [hump(a), hump(b)];
      f.beam(at(a, s, ya), at(b, s, yb), 0.3, RUST);
      f.beam(at(a, s, -1.4), at(b, s, -1.4), 0.34, RUST);
      f.beam(at(a, s, -1.4), at(a, s, ya), 0.2, RUST);
      f.beam(k % 2 ? at(a, s, -1.4) : at(a, s, ya), k % 2 ? at(b, s, yb) : at(b, s, -1.4), 0.17, RUST);
    }
  for (let k = 0; k <= panels; k += 2)
    f.beam(at(k / panels, half + 0.4, hump(k / panels)), at(k / panels, -half - 0.4, hump(k / panels)), 0.16, RUST);
}

const LONG = [cables, steelArches, stoneArches, timberArches];

function foot(f, land, bridge, k) {
  const { at, length, half, along } = bridge;
  const [x, , z] = at(0.5, 0, 0);
  if (land.bedAt(x, z) < -6 && k !== 3) {
    const pick = Math.floor(chance(Math.round(x * 3 + z * 7), 4) * 97);
    (length > 320 ? LONG[pick % 4] : LONG[2 + (pick % 2)])(f, land, bridge);
    return;
  }
  if (k !== 1 && k !== 2) return;
  const n = Math.max(1, Math.round(length / 45) - 1);
  for (let i = 1; i <= n; i++) {
    const p = at(i / (n + 1), 0, -0.6);
    f.shaft(p, land.bedAt(p[0], p[2]) - 1, along, half * 0.6, 0.45, '#b9ae9b');
  }
}
function gaps(line, land) {
  const out = [];
  let open = null;
  let last = null;
  for (let i = 2; i < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE));
    for (let k = i === 2 ? 0 : 1; k <= n; k++) {
      const p = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
      const over = land.bedAt(...p) < GAP;
      if (over && !open) open = [last ?? p];
      if (open) open.push(p);
      if (!over && open) {
        out.push(open);
        open = null;
      }
      last = p;
    }
  }
  return open ? [...out, open] : out;
}

function viaduct(f, land, points) {
  const run = [0];
  for (let i = 1; i < points.length; i++)
    run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = run.at(-1);
  if (length < 8) return;
  const half = 6.9;
  const at = (t, s, y) => {
    const d = Math.max(0, Math.min(1, t)) * length;
    let k = 1;
    while (k < run.length - 1 && run[k] < d) k++;
    const u = (d - run[k - 1]) / (run[k] - run[k - 1] || 1);
    const [a, b] = [points[k - 1], points[k]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [
      a[0] + (b[0] - a[0]) * u - ((b[1] - a[1]) / l) * s,
      0.2 + y,
      a[1] + (b[1] - a[1]) * u + ((b[0] - a[0]) / l) * s,
    ];
  };
  const [first, end] = [at(0, 0, 0), at(1, 0, 0)];
  const reach = Math.hypot(end[0] - first[0], end[2] - first[2]) || 1;
  const along = [(end[0] - first[0]) / reach, (end[2] - first[2]) / reach];
  const n = Math.max(2, Math.ceil(length / 12));
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    for (const s of [half, -half]) {
      f.quad(at(a, s, 0.05), at(b, s, 0.05), at(b, s, -1.5), at(a, s, -1.5), RUST);
      f.beam(at(a, s, 1.2), at(b, s, 1.2), 0.06, '#3c4a46');
      for (const u of [0, 0.5]) f.beam(at(a + (b - a) * u, s, 0), at(a + (b - a) * u, s, 1.2), 0.05, '#3c4a46');
    }
    f.quad(at(a, half, -1.5), at(b, half, -1.5), at(b, -half, -1.5), at(a, -half, -1.5), '#5b4a40');
    f.quad(at(a, half, 0.02), at(b, half, 0.02), at(b, -half, 0.02), at(a, -half, 0.02), '#a89a84');
  }
  const mid = at(0.5, 0, 0);
  const deep = land.bedAt(mid[0], mid[2]);
  (length > 240 && deep < -15 ? truss : deep < -8 ? stoneArches : timberArches)(f, land, { at, length, half, along });
}

export function makeBridges(G, land) {
  const f = new Frame();
  for (const [x0, z0, x1, z1, k] of G.bridges) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const along = [(x1 - x0) / length, (z1 - z0) / length];
    const [nx, nz] = [-along[1], along[0]];
    const n = k === 3 ? 8 : Math.max(8, Math.min(60, (length / 7) | 0));
    const rise = bridgeRise(length, k);
    const half = k === 3 ? 1.5 : k === 2 ? 4 : 2.8;
    const deck = k === 3 ? '#a4402c' : '#b98a5c';
    const rail = k === 3 ? '#c23a26' : k === 2 ? '#f4efe4' : k === 1 ? '#e8e2d4' : '#8d8272';
    const at = (t, s, y) => [
      x0 + (x1 - x0) * t + nx * s,
      0.35 + rise * Math.sin(Math.PI * t) + y,
      z0 + (z1 - z0) * t + nz * s,
    ];
    for (let i = 0; i < n; i++) {
      const a = i / n;
      const b = (i + 1) / n;
      f.quad(at(a, half, 0), at(b, half, 0), at(b, -half, 0), at(a, -half, 0), deck);
      for (const s of [half, -half]) {
        f.quad(at(a, s, 0), at(b, s, 0), at(b, s, -0.7), at(a, s, -0.7), rail);
        f.beam(at(a, s, 1.15), at(b, s, 1.15), 0.07, rail);
        f.beam(at(a, s, 0), at(a, s, 1.2), 0.06, rail);
      }
      f.quad(at(a, half, -0.7), at(b, half, -0.7), at(b, -half, -0.7), at(a, -half, -0.7), rail);
      if (k) continue;
      const under = (t) => Math.max(-6, -0.7 - 7 * Math.abs(t * 2 - 1) ** 2.4);
      for (const s of [half, -half])
        f.quad(at(a, s, -0.6), at(b, s, -0.6), at(b, s, under(b)), at(a, s, under(a)), STONE);
      f.quad(at(a, half, under(a)), at(b, half, under(b)), at(b, -half, under(b)), at(a, -half, under(a)), '#8f8371');
    }
    foot(f, land, { at, length, half, along }, k);
  }
  for (const p of G.tbridges) {
    const middle = [(p[0] + p.at(-2)) / 2, (p[1] + p.at(-1)) / 2];
    if (land.bedAt(...middle) > HIGH - 3)
      viaduct(
        f,
        land,
        Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]),
      );
  }
  const built = new Set();
  for (const { p } of G.trams)
    for (const points of gaps(p, land)) {
      const [a, b] = [points[0], points.at(-1)].map((q) => q.map((v) => Math.round(v / 14)).join()).sort();
      const key = `${a};${b}`;
      if (built.has(key)) continue;
      built.add(key);
      viaduct(f, land, points);
    }
  return f.mesh();
}
