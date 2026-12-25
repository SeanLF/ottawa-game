import { Form, GLOW, LARCH, LEAF, pick, WOOD } from "./made.mjs";

const DARK = [0.24, 0.14, 0.08], CORD = [0.05, 0.045, 0.04], WARM = [0.95, 0.74, 0.42], PALE = [0.96, 0.86, 0.66], FIR = [[0.035, 0.10, 0.045], [0.05, 0.13, 0.05], [0.03, 0.085, 0.05]];
const ring = (n, f) => Array.from({ length: n }, (_, k) => f((k / n) * Math.PI * 2, k)), plus = (a, b) => a.map((v, k) => v + b[k]);
/** A bulb as an octahedron: eight faces look round enough at the size of a fist. */
const bulb = (f, [x, y, z], r, colour = WARM) => { const p = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map((q) => plus(q, [x, y, z])); for (let k = 0; k < 4; k += 1) { const a = p[k], b = p[(k + 1) % 4]; f.face([b, a, [x, y + r, z]], colour, GLOW); f.face([a, b, [x, y - r, z]], colour, GLOW); } };
const globe = (f, mid, r, n) => { const at = (a, b) => [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)].map((v, k) => mid[k] + v * r), rows = Math.ceil(n / 2); for (let j = 0; j < rows; j += 1) for (let k = 0; k < n; k += 1) { const [a, b] = [k, k + 1].map((v) => (v / n) * Math.PI * 2), [c, d] = [j, j + 1].map((v) => (v / rows) * Math.PI); f.face([at(a, c), at(b, c), at(b, d), at(a, d)], [0.9, 0.6, 0.3], GLOW); } };
const path = (f, points, wide, tall, colour, look = WOOD) => { for (let k = 1; k < points.length; k += 1) f.beam(points[k - 1], points[k], wide, tall, colour, look); };

/** Lights over a street, hung between two house fronts `wide` metres apart. The lowest bulb stays 4.9 m above the ground, clear of a delivery van. */
const HANG = 5.9, SAG = 0.95;
const string = (wide) => (level) => {
  const f = new Form(), at = (u) => [(u - 0.5) * wide, HANG - SAG * 4 * u * (1 - u), 0], parts = pick(level, 18, 8, 4), many = pick(level, Math.round(wide / 0.42), Math.round(wide / 0.62), Math.round(wide / 1.25)), r = pick(level, 0.05, 0.062, 0.1);
  path(f, Array.from({ length: parts + 1 }, (_, k) => at(k / parts)), 0.016, 0.016, CORD, 0);
  for (let k = 0; k < many; k += 1) { const [x, y, z] = at((k + 0.5) / many); bulb(f, [x, y - 0.09, z], r); }
  return f;
};

export const shown = {
  lights_16: string(16), lights_17: string(17), lights_18: string(18), lights_19: string(19), lights_20: string(20),
  /** Five timber hoops to walk through, 4 m wide and 3.8 m high. */
  lit_gate: (level) => {
    const f = new Form(), n = pick(level, 14, 9, 6), wide = 2, low = 1.8;
    for (let h = 0; h < 5; h += 1) {
      const z = (h - 2) * 1.5, line = [[-wide, 0, z], ...Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [Math.cos(a) * wide, low + Math.sin(a) * wide, z]; }), [wide, 0, z]];
      path(f, line, 0.07, 0.13, h % 2 ? LARCH : DARK);
      const many = pick(level, 44, 24, 12), long = low * 2 + Math.PI * wide;
      for (let k = 0; k < many; k += 1) { const s = ((k + 0.5) / many) * long, a = Math.PI - (s - low) / wide, [x, y] = s < low ? [-wide, s] : s > long - low ? [wide, long - s] : [Math.cos(a) * wide, low + Math.sin(a) * wide], l = Math.hypot(x, Math.max(0, y - low)) || 1; bulb(f, [x - (x / l) * 0.1, y - (Math.max(0, y - low) / l) * 0.1, z], pick(level, 0.034, 0.045, 0.075)); }
    }
    return f;
  },
  /** A paper star of 26 points on a timber foot, 3.4 m high. */
  lit_star: (level) => {
    const f = new Form(), mid = [0, 2.1, 0], base = 0.5, ways = [];
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) { const l = Math.hypot(x, y, z); ways.push([x / l, y / l, z / l]); }
    for (const [k, d] of ways.entries()) {
      const long = Math.abs(d[1]) < 0.1 && (Math.abs(d[0]) > 0.99 || Math.abs(d[2]) > 0.99) || Math.abs(d[1]) > 0.99 ? 1.3 : 1.02, side = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2], 0, -d[0]].map((v) => v / Math.hypot(d[0], d[2])), top = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]], foot = ring(4, (a) => mid.map((v, q) => v + d[q] * base * 0.82 + (side[q] * Math.cos(a) + top[q] * Math.sin(a)) * 0.25)), tip = mid.map((v, q) => v + d[q] * long);
      for (let q = 0; q < 4; q += 1) f.face([foot[q], foot[(q + 1) % 4], tip], (k + q) % 2 ? PALE : [0.86, 0.56, 0.26], GLOW);
    }
    for (const [x, z] of [[-0.6, -0.35], [0.6, -0.35], [0, 0.7]]) f.beam([x, 0, z], [x * 0.12, 1.3, z * 0.12], 0.07, 0.07, DARK);
    return f;
  },
  /** Three balls of willow with a light inside, the largest taller than a grown man. */
  lit_balls: (level) => {
    const f = new Form();
    for (const [x, z, r] of [[-0.75, 0, 1.15], [1.05, 0.35, 0.72], [0.35, 1.25, 0.45]]) {
      const n = pick(level, 20, 12, 8), hoops = pick(level, 9, 6, 4), mid = [x, r + 0.02, z];
      for (let h = 0; h < hoops; h += 1) {
        const tilt = (h / hoops) * Math.PI, lean = 0.5 + 0.9 * ((h * 0.618) % 1), at = (a) => { const u = Math.cos(a) * r, v = Math.sin(a) * r, y = v * Math.sin(lean), w = v * Math.cos(lean); return [mid[0] + u * Math.cos(tilt) - w * Math.sin(tilt), mid[1] + y, mid[2] + u * Math.sin(tilt) + w * Math.cos(tilt)]; };
        path(f, [...ring(n, at), at(0)], 0.035 * r + 0.012, 0.035 * r + 0.012, h % 2 ? LARCH : DARK);
        if (level !== "far") for (const p of ring(pick(level, 14, 7, 0), (a) => at(a + 0.2))) bulb(f, p.map((v, q) => mid[q] + (v - mid[q]) * 0.95), 0.03);
      }
      globe(f, mid, r * 0.46, pick(level, 12, 8, 5));
    }
    return f;
  },
  /** The tree of the street, 8.6 m, with lights from bottom to top. */
  lit_tree: (level) => {
    const f = new Form(), high = 8.6, wide = 2.3, from = 0.7, tiers = pick(level, 15, 9, 5), round = pick(level, 26, 15, 8);
    f.beam([0, 0, 0], [0, high - 0.5, 0], 0.26, 0.26, DARK);
    f.box([-0.75, 0, -0.75], [0.75, 0.55, 0.75], LARCH, WOOD, "b");
    for (let t = 0; t < tiers; t += 1) {
      const u = t / tiers, y = from + (high - from - 0.3) * u, r = wide * (1 - u) ** 0.9 + 0.16, drop = 0.34 + 0.5 * (1 - u), rise = ((high - from) / tiers) * 1.45;
      for (const [k, a] of ring(round, (v) => v + t * 0.7).entries()) {
        const luck = Math.abs(Math.sin(t * 12.9 + k * 78.2)), out = r * (0.84 + 0.26 * luck), half = (Math.PI / round) * 1.35, c = FIR[(t + k) % 3].map((v) => v * (0.8 + 0.5 * luck)), p = (b, q, h) => [Math.cos(b) * q, h, Math.sin(b) * q];
        f.face([p(a, 0.1, y + rise), p(a + half, out * 0.72, y + 0.06), p(a, out, y - drop * 0.55), p(a - half, out * 0.72, y + 0.06)], c, LEAF, [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8]);
      }
    }
    const many = pick(level, 260, 120, 44);
    for (let k = 0; k < many; k += 1) { const u = 1 - Math.sqrt(1 - (k + 0.5) / many), a = k * 2.399, r = wide * (1 - u) ** 0.9 + 0.12; bulb(f, [Math.cos(a) * r, from + (high - from - 0.4) * u + 0.05, Math.sin(a) * r], pick(level, 0.042, 0.058, 0.1), k % 5 ? WARM : [0.95, 0.42, 0.2]); }
    for (let k = 0; k < 6; k += 1) { const a = (k * Math.PI) / 3, b = a + Math.PI / 6, c = a - Math.PI / 6; f.face([[Math.sin(c) * 0.12, high + Math.cos(c) * 0.12, 0], [Math.sin(a) * 0.36, high + Math.cos(a) * 0.36, 0], [Math.sin(b) * 0.12, high + Math.cos(b) * 0.12, 0], [0, high, 0.09]], PALE, GLOW); }
    return f;
  },
};
