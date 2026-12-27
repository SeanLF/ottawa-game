// @ts-nocheck
/**
 * The Three Watchmen by James Hart (7idansuu), bronze, cast in 2010: shaped as a field of distances after the photos The Three Watchmen - 01 to 04.jpg on Wikimedia Commons, then turned into triangles. usage: node watchmen-made.ts
 * 14 feet high after the map. One is a metre, z up; a figure looks along +x and the other two are the same, turned by a third.
 */
import { writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";

const CELL = 0.012,
  { hypot, min, max, abs, sin, cos, PI } = Math,
  TURN = (2 * PI) / 3;
const mix = (a, b, t) => a + (b - a) * t,
  soft = (a, b, k) => {
    const h = min(1, max(0, 0.5 + (0.5 * (b - a)) / k));
    return mix(b, a, h) - k * h * (1 - h);
  },
  cut = (a, b, k) => -soft(-a, b, k);
const egg = (x, y, z, [cx, cy, cz], [rx, ry, rz]) => {
  const a = (x - cx) / rx,
    b = (y - cy) / ry,
    c = (z - cz) / rz,
    k0 = hypot(a, b, c),
    k1 = hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
const rod = (x, y, z, a, b, r, s = r) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    p = [x - a[0], y - a[1], z - a[2]],
    t = min(1, max(0, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2])));
  return hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - mix(r, s, t);
};
const round = (turn, r, z) => [r * cos((turn * PI) / 180), r * sin((turn * PI) / 180), z];
/** The hat: a wide brim, then four rings that swell a little, one on the other. */
const hat = (x, y, z) => {
  const r = hypot(x - 0.32, y),
    k = min(3, max(0, Math.floor((z - 2.36) / 0.4775))),
    up = (z - 2.36) / 0.4775 - k,
    wide = 0.262 - (0.03 * max(0, abs(up - 0.5) * 2 - 0.86)) / 0.14;
  const rings = max(r - wide, 2.36 - z, z - 4.27) * 0.9,
    t = min(1, max(0, (z - 2.04) / 0.34)),
    brim = max(r - mix(0.36, 0.2, t ** 0.55), 2.035 - z, z - 2.4) * 0.8;
  return min(rings, brim);
};
/** The head, and the relief on it: metres round the face from its middle (always counted as positive) and height give how far the bronze stands out. */
const bump = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v)),
  ridge = (d, wide) => Math.exp(-((d / wide) ** 2)),
  along = (l, v) => {
    if (v <= l[0][0]) return l[0][1];
    for (let k = 1; k < l.length; k += 1)
      if (v <= l[k][0]) return mix(l[k - 1][1], l[k][1], bump((v - l[k - 1][0]) / (l[k][0] - l[k - 1][0])));
    return l.at(-1)[1];
  };
const FRONT = [
  [1.17, 0.12],
  [1.24, 0.235],
  [1.33, 0.305],
  [1.42, 0.325],
  [1.55, 0.325],
  [1.72, 0.32],
  [1.86, 0.305],
  [2.06, 0.26],
];
const relief = (s, z) => {
  const u = s - 0.275,
    eye = 1.745 - 0.05 * u,
    h = z - eye,
    almond = 1 - (abs(u) / 0.215) ** 1.35 - (abs(h) / (h > 0 ? 0.108 : 0.088)) ** 1.6,
    iris = 1 - (u / 0.122) ** 2 - ((h - 0.002) / 0.084) ** 2;
  let d =
    -0.024 * bump(almond / 0.35) +
    0.013 * ridge(almond, 0.13) * bump((0.26 - abs(u)) / 0.05) +
    0.03 * Math.sqrt(max(0, min(1, iris * 1.2)));
  const brow = z - (1.905 - 1.5 * max(0, s - 0.24) ** 2 - 1.1 * max(0, 0.24 - s) ** 1.6);
  d += 0.034 * ridge(brow, 0.052) * bump((0.52 - s) / 0.12);
  d +=
    0.085 * bump((0.1 - s) / 0.085) * bump((z - 1.515) / 0.045) * bump((1.8 - z) / 0.24) +
    0.032 * ridge(hypot((s - 0.085) / 1.15, z - 1.555), 0.042);
  const cheek = z - (1.6 - 2.2 * (s - 0.27) ** 2);
  d += 0.014 * ridge(cheek, 0.05) * bump((s - 0.1) / 0.06) * bump((0.44 - s) / 0.08);
  const long = bump((0.4 - s) / 0.1),
    lips = 1.425 + 0.02 * s;
  d +=
    long *
    (0.052 * bump((0.044 - abs(z - lips - 0.044)) / 0.026) + 0.046 * bump((0.042 - abs(z - lips + 0.044)) / 0.026));
  return d;
};
const head = (x, y, z) => {
  const w = abs(y),
    rho = along(FRONT, z),
    cx = 0.355 - 0.04 * bump((z - 1.8) / 0.25),
    a = (x - cx) / 1.06,
    r = hypot(a, w),
    turn = Math.atan2(w, a);
  return max(r - rho - (turn < 2 ? relief(turn * 0.325, z) : 0), 1.17 - z, z - 2.06) * 0.75;
};
/** Knees drawn up, the shins, the hands on them, and the feet. Arm and hand of the neighbour meet halfway, at 60 degrees. */
const body = (x, y, z) => {
  const w = abs(y),
    turn = (Math.atan2(w, x) * 180) / PI,
    r = hypot(x, y),
    shin = 37,
    at = (t, e, h) => round(t, e, h);
  let d = egg(x, y, z, [0.12, 0, 0.75], [0.36, 0.36, 0.72]);
  const leg = soft(
    rod(x, w, z, at(shin, 0.4, 0.12), at(shin, 0.44, 1.2), 0.115, 0.13),
    rod(x, w, z, at(shin, 0.44, 1.2), at(shin - 6, 0.12, 0.95), 0.13, 0.14),
    0.05,
  );
  d = soft(d, leg, 0.045);
  d = soft(d, rod(x, w, z, at(55, 0.33, 1.25), at(58, 0.42, 0.8), 0.1, 0.1), 0.05);
  const wrist = rod(x, w, z, at(shin + 6, 0.585, 0.7), at(61, 0.56, 0.69), 0.125, 0.112);
  d = soft(d, wrist, 0.04);
  for (let k = 0; k < 4; k += 1) {
    const h = 0.86 - k * 0.098,
      tip = k === 3 ? 21 : 18.5;
    d = min(
      d,
      soft(
        rod(x, w, z, at(shin + 8, 0.6, h), at(shin - 6, 0.615, h), 0.055),
        rod(x, w, z, at(shin - 6, 0.615, h), at(tip, 0.53, h - 0.01), 0.053, 0.047),
        0.02,
      ),
    );
  }
  const ring = hypot(max(0, abs(r - 0.36) - 0.09), max(0, abs(z - 0.13) - 0.055)) - 0.085,
    foot = cut(ring, turn < 90 ? w - 0.013 : 1, 0.03);
  d = min(d, max(foot, -z));
  return max(d, -z);
};
const one = (x, y, z) =>
  hypot(x, y) > 0.84 || z < -0.03 || z > 4.3
    ? 0.05
    : z > 2.45
      ? hat(x, y, z)
      : z > 1.95
        ? min(hat(x, y, z), head(x, y, z))
        : z > 1.5
          ? head(x, y, z)
          : z > 1.15
            ? min(head(x, y, z), body(x, y, z))
            : body(x, y, z);
const field = (x, y, z) => {
  let d = z > 1.2 && z < 2.3 ? hypot(x, y) - 0.2 : z >= 2.3 ? max(hypot(x, y) - 0.12, z - 4.0) : 1;
  for (let k = 0; k < 3; k += 1) {
    const c = cos(k * TURN),
      s = sin(k * TURN);
    d = min(d, one(x * c + y * s, y * c - x * s, z));
  }
  return d;
};
/** Surface nets: one corner in each cell the surface passes through. */
const nets = (cell, [x0, y0, z0], [nx, ny, nz]) => {
  const f = new Float32Array(nx * ny * nz),
    id = (i, j, k) => i + nx * (j + ny * k),
    spot = new Int32Array(nx * ny * nz).fill(-1),
    v = [],
    n = [],
    t = [];
  for (let k = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1)
      for (let i = 0; i < nx; i += 1) f[id(i, j, k)] = field(x0 + i * cell, y0 + j * cell, z0 + k * cell);
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        const q = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => f[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
        if (q.every((a) => a < 0) || q.every((a) => a >= 0)) continue;
        const sum = [0, 0, 0];
        let many = 0;
        for (const [a, b] of [
          [0, 1],
          [2, 3],
          [4, 5],
          [6, 7],
          [0, 2],
          [1, 3],
          [4, 6],
          [5, 7],
          [0, 4],
          [1, 5],
          [2, 6],
          [3, 7],
        ])
          if (q[a] < 0 !== q[b] < 0) {
            const s = q[a] / (q[a] - q[b]);
            many += 1;
            for (const e of [0, 1, 2]) {
              const p = (a >> e) & 1,
                r = (b >> e) & 1;
              sum[e] += p + (r - p) * s;
            }
          }
        const p = [x0 + (i + sum[0] / many) * cell, y0 + (j + sum[1] / many) * cell, z0 + (k + sum[2] / many) * cell],
          h = cell * 0.6,
          g = [
            field(p[0] + h, p[1], p[2]) - field(p[0] - h, p[1], p[2]),
            field(p[0], p[1] + h, p[2]) - field(p[0], p[1] - h, p[2]),
            field(p[0], p[1], p[2] + h) - field(p[0], p[1], p[2] - h),
          ],
          l = hypot(...g) || 1;
        spot[id(i, j, k)] = v.length / 3;
        v.push(...p);
        n.push(...g.map((c) => c / l));
      }
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1)
        for (const [b, r] of [
          [
            id(i + 1, j, k),
            [
              [0, 0, 0],
              [0, -1, 0],
              [0, -1, -1],
              [0, 0, -1],
            ],
          ],
          [
            id(i, j + 1, k),
            [
              [0, 0, 0],
              [0, 0, -1],
              [-1, 0, -1],
              [-1, 0, 0],
            ],
          ],
          [
            id(i, j, k + 1),
            [
              [0, 0, 0],
              [-1, 0, 0],
              [-1, -1, 0],
              [0, -1, 0],
            ],
          ],
        ]) {
          const a = f[id(i, j, k)],
            c = f[b];
          if (a < 0 === c < 0) continue;
          const q = r.map(([x, y, z]) => spot[id(i + x, j + y, k + z)]);
          if (q.includes(-1)) continue;
          const w = a < 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]];
          t.push(...w);
        }
  return { v: new Float32Array(v), n, t: new Uint32Array(t) };
};
await MeshoptSimplifier.ready;
const whole = nets(
    CELL,
    [-0.86, -0.86, -0.05],
    [Math.ceil(1.72 / CELL), Math.ceil(1.72 / CELL), Math.ceil(4.4 / CELL)],
  ),
  out = {};
for (const [name, most, error] of [
  ["near", Number(process.argv[2] ?? 14000), 0.004],
  ["far", 500, 0.1],
]) {
  const [kept, off] = MeshoptSimplifier.simplifyWithAttributes(
      whole.t,
      whole.v,
      3,
      new Float32Array(whole.n),
      3,
      [0.3, 0.3, 0.3],
      null,
      most * 3,
      error,
      [],
    ),
    ids = [...new Set(kept)],
    to = new Map(ids.map((k, i) => [k, i]));
  out[name] = {
    v: ids.flatMap((k) => [0, 1, 2].map((c) => Math.round(whole.v[k * 3 + c] * 1000) / 1000)),
    n: ids.flatMap((k) => [0, 1, 2].map((c) => Math.round(whole.n[k * 3 + c] * 100) / 100)),
    t: [...kept].map((k) => to.get(k)),
  };
  console.log(name, whole.t.length / 3, kept.length / 3, off);
}
writeFileSync(new URL("./watchmen.json", import.meta.url), JSON.stringify(out));
