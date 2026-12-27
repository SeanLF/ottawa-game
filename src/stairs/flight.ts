import rules from "./stairs.json" with { type: "json" };

/** One stair of the map, as the city server gives it. `at` holds x, y, height and the lowest ground for each point where it bends or changes its slope. */
export interface Stair {
  id: number;
  wide: number;
  sort: number;
  n: number;
  at: number[] /** Ground beside the stair at each point of `at`, left and right of the way the points run. */;
  bank?: number[];
}
export interface Cut {
  s: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  line: number;
  low: number /** Ground at the side of the normal, and at the other side. */;
  bank: [number, number];
}
export interface Flight {
  stair: Stair;
  cuts: Cut[];
  risers: number[];
  foot: number;
  rise: number;
  long: number;
  box: [x0: number, y0: number, x1: number, y1: number];
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Spot = [s: number, z: number];
/** The piece of a line that holds this way along it. Past the end, also by a rounding, it is the last piece. */
const pieceAt = (far: readonly number[], s: number): number => {
  const k = far.findIndex((d) => d >= s - 1e-6);
  return k < 0 ? far.length - 1 : Math.max(1, k);
};
const heightAt = (line: Spot[], s: number) => {
  const k = pieceAt(
      line.map((p) => p[0]),
      s,
    ),
    [a, b] = [line[k - 1], line[k]];
  return b[0] > a[0] ? mix(a[1], b[1], Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0])))) : b[1];
};
/** A flat landing round each sharp bend, because steps cannot turn a corner; the steps before it climb a little steeper instead. */
const landings = (line: Spot[], bends: [s: number, reach: number][], steepest = 0.9): Spot[] => {
  let out = line;
  for (const [s, reach] of bends) {
    const a = s - reach,
      b = s + reach,
      from = [...out].reverse().find((p, k, all) => p[0] <= a && all[k + 1]?.[1] === p[1]) ?? out[0],
      was = heightAt(out, a),
      flat = Math.max(was, Math.min(heightAt(out, b), from[1] + steepest * (a - from[0]))),
      before = out.filter((p) => p[0] < a - 1e-6),
      grow = was > from[1] ? (flat - from[1]) / (was - from[1]) : 1;
    out = [
      ...before.map(([q, z]): Spot => [q, q > from[0] ? from[1] + (z - from[1]) * grow : z]),
      [a, flat],
      [b, flat],
      ...out.filter((p) => p[0] > b + 1e-6),
    ];
  }
  return out;
};
/** A stair that ends on a ramp or at the mouth of a tunnel ends at that floor: the city only knew the street beside or above it. It keeps its landings, unless it now leads the other way. Its side walls stay low where that floor goes on beside it. */
export const footed = (stair: Stair, floor: (x: number, y: number) => number | null): Stair => {
  const ends = [stair.at.slice(0, 3), stair.at.slice(-4, -1)],
    was = ends.map((e) => e[2]),
    now = ends.map(([x, y, z]) => {
      const f = floor(x, y);
      return f !== null && Math.abs(f - z) > rules.miss ? f : z;
    });
  if (now[0] === was[0] && now[1] === was[1]) return stair;
  const old = was[1] - was[0],
    rise = now[1] - now[0],
    keeps = old * rise > 0 && Math.abs(old) > rules.miss * 2,
    wide = stair.wide / 2 + rules.beside,
    points = stair.at.length / 4,
    at: number[] = [],
    bank: number[] = [],
    far = [0];
  for (let k = 1; k < points; k += 1)
    far.push(far[k - 1] + Math.hypot(stair.at[k * 4] - stair.at[k * 4 - 4], stair.at[k * 4 + 1] - stair.at[k * 4 - 3]));
  for (let k = 1; k < points; k += 1) {
    const a = stair.at.slice(k * 4 - 4, k * 4),
      b = stair.at.slice(k * 4, k * 4 + 4),
      l = far[k] - far[k - 1] || 1,
      n = Math.max(1, Math.ceil(l / rules.miss)),
      nx = (-(b[1] - a[1]) / l) * wide,
      ny = ((b[0] - a[0]) / l) * wide;
    for (let q = k === 1 ? 0 : 1; q <= n; q += 1) {
      const mix = (from: number, to: number) => from + ((to - from) * q) / n,
        x = mix(a[0], b[0]),
        y = mix(a[1], b[1]),
        z = mix(a[2], b[2]),
        side = (c: number) => {
          const had = stair.bank;
          return had ? mix(had[k * 2 - 2 + c], had[k * 2 + c]) : z;
        };
      at.push(
        x,
        y,
        now[0] + rise * (keeps ? (z - was[0]) / old : mix(far[k - 1], far[k]) / far[points - 1]),
        mix(a[3], b[3]),
      );
      bank.push(floor(x + nx, y + ny) ?? side(0), floor(x - nx, y - ny) ?? side(1));
    }
  }
  return { ...stair, at, bank: stair.bank && bank, n: Math.max(1, Math.round(Math.abs(rise) / rules.step)) };
};
/** Lays a stair out from its low end to its high end: where each riser stands, and a cut across it there and at each bend. */
export const flight = (stair: Stair): Flight => {
  let nodes = Array.from({ length: stair.at.length / 4 }, (_, k) => stair.at.slice(k * 4, k * 4 + 4));
  const turned = nodes[nodes.length - 1][2] < nodes[0][2],
    pairs = nodes.map((n, k): [number, number] =>
      stair.bank ? [stair.bank[k * 2], stair.bank[k * 2 + 1]] : [n[3], n[3]],
    ),
    banks = turned ? pairs.reverse().map(([l, r]): [number, number] => [r, l]) : pairs;
  if (turned) nodes = nodes.reverse();
  const far = [0];
  for (let k = 1; k < nodes.length; k += 1)
    far.push(far[k - 1] + Math.hypot(nodes[k][0] - nodes[k - 1][0], nodes[k][1] - nodes[k - 1][1]));
  const way = nodes.slice(1).map((b, k) => {
      const l = far[k + 1] - far[k] || 1;
      return [(b[0] - nodes[k][0]) / l, (b[1] - nodes[k][1]) / l];
    }),
    foot = nodes[0][2],
    long = far[far.length - 1],
    rise = (nodes[nodes.length - 1][2] - foot) / stair.n;
  const normal = (k: number) => {
    const u = way[Math.max(0, k - 1)],
      v = way[Math.min(way.length - 1, k)],
      x = u[0] + v[0],
      y = u[1] + v[1],
      l = Math.hypot(x, y);
    if (l < 0.5) return [-v[1], v[0]];
    const c = Math.min(2, 1 / Math.max(0.1, (x * v[0] + y * v[1]) / l));
    return [(-y / l) * c, (x / l) * c];
  };
  const half = stair.wide / 2 + rules.cheek.wide,
    turn = (k: number) => Math.acos(Math.min(1, Math.max(-1, way[k - 1][0] * way[k][0] + way[k - 1][1] * way[k][1]))),
    sharp = Array.from({ length: Math.max(0, nodes.length - 2) }, (_, k) => k + 1).filter((k) => turn(k) > rules.sharp),
    room = (k: number, side: number) =>
      (far[side > 0 ? k + 1 : k] - far[side > 0 ? k : k - 1]) * (sharp.includes(k + side) ? 0.5 : 0.95);
  const bends = sharp.map((k): [number, number] => [
      far[k],
      Math.min(half * Math.tan(Math.min(turn(k), 2.1) / 2), room(k, 1), room(k, -1)),
    ]),
    line = landings(
      nodes.map((n, k): Spot => [far[k], n[2]]),
      bends,
    );
  const risers = Array.from({ length: stair.n }, (_, i) => {
    const z = foot + i * rise + (i ? 1e-4 : Math.min(rules.start, rise / 3)),
      k = Math.max(
        1,
        line.findIndex((n) => n[1] > z),
      );
    return mix(line[k - 1][0], line[k][0], (z - line[k - 1][1]) / Math.max(1e-6, line[k][1] - line[k - 1][1]));
  });
  const cut = (s: number): Cut => {
    const k = pieceAt(far, s),
      a = nodes[k - 1],
      b = nodes[k],
      t = Math.min(1, Math.max(0, (s - far[k - 1]) / (far[k] - far[k - 1] || 1))),
      [nx, ny] = t > 0.999 ? normal(k) : t < 0.001 ? normal(k - 1) : [-way[k - 1][1], way[k - 1][0]];
    return {
      s,
      x: mix(a[0], b[0], t),
      y: mix(a[1], b[1], t),
      nx,
      ny,
      line: heightAt(line, s),
      low: Math.min(a[3], b[3]),
      bank: [mix(banks[k - 1][0], banks[k][0], t), mix(banks[k - 1][1], banks[k][1], t)],
    };
  };
  const cuts = [...new Set([...risers, ...far, ...line.map((p) => p[0])].map((s) => Math.round(s * 1000) / 1000))]
      .sort((a, b) => a - b)
      .map(cut),
    r = stair.wide / 2 + rules.cheek.wide;
  return {
    stair,
    cuts,
    risers,
    foot,
    rise,
    long,
    box: [
      Math.min(...nodes.map((n) => n[0])) - r,
      Math.min(...nodes.map((n) => n[1])) - r,
      Math.max(...nodes.map((n) => n[0])) + r,
      Math.max(...nodes.map((n) => n[1])) + r,
    ],
  };
};
/** Height of the flat tread that is drawn from here on. */
export const flatAt = ({ risers, foot, rise }: Flight, s: number): number =>
  foot + risers.filter((r) => r <= s).length * rise;
/** Height of the tread at a way along the stair; just before a riser the foot is already going up. */
export const treadAt = ({ risers, foot, rise }: Flight, s: number): number => {
  let k = 0;
  while (k < risers.length && risers[k] <= s) k += 1;
  const next = risers[k],
    up = next === undefined ? 0 : Math.max(0, 1 - (next - s) / rules.lip);
  return foot + (k + up) * rise;
};
/** Where someone at this spot stands on the stair, or null beside it. */
export const standing = (f: Flight, x: number, y: number): number | null => {
  if (x < f.box[0] || y < f.box[1] || x > f.box[2] || y > f.box[3]) return null;
  const first = f.cuts[0],
    last = f.cuts[f.cuts.length - 1],
    before = (x - first.x) * first.ny - (y - first.y) * first.nx,
    behind = (x - last.x) * last.ny - (y - last.y) * last.nx;
  let best = Infinity,
    at = 0;
  for (let k = 1; k < f.cuts.length; k += 1) {
    const a = f.cuts[k - 1],
      b = f.cuts[k],
      dx = b.x - a.x,
      dy = b.y - a.y,
      t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))),
      off = Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
    if (off < best) {
      best = off;
      at = mix(a.s, b.s, t);
    }
  }
  return best > f.stair.wide / 2 || (at <= first.s && before < 0) || (at >= last.s && behind > 0)
    ? null
    : treadAt(f, at);
};
