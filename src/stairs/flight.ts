import { MathUtils } from "three";
import rules from "./stairs.json" with { type: "json" };

export interface Stair {
  id: number;
  wide: number;
  sort: number;
  n: number;
  at: number[];
  bank?: number[];
}
export interface Cut {
  s: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  line: number;
  low: number;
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
type Spot = [s: number, z: number];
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
  return b[0] > a[0] ? MathUtils.lerp(a[1], b[1], Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0])))) : b[1];
};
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
      const t = q / n,
        x = MathUtils.lerp(a[0], b[0], t),
        y = MathUtils.lerp(a[1], b[1], t),
        z = MathUtils.lerp(a[2], b[2], t),
        side = (c: number) => {
          const had = stair.bank;
          return had ? MathUtils.lerp(had[k * 2 - 2 + c], had[k * 2 + c], t) : z;
        };
      at.push(
        x,
        y,
        now[0] + rise * (keeps ? (z - was[0]) / old : MathUtils.lerp(far[k - 1], far[k], t) / far[points - 1]),
        MathUtils.lerp(a[3], b[3], t),
      );
      bank.push(floor(x + nx, y + ny) ?? side(0), floor(x - nx, y - ny) ?? side(1));
    }
  }
  return { ...stair, at, bank: stair.bank && bank, n: Math.max(1, Math.round(Math.abs(rise) / rules.step)) };
};
const risersOf = (line: Spot[], foot: number, rise: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => {
    const z = foot + i * rise + (i ? 1e-4 : Math.min(rules.start, rise / 3)),
      k = Math.max(
        1,
        line.findIndex((p) => p[1] > z),
      );
    return MathUtils.lerp(
      line[k - 1][0],
      line[k][0],
      (z - line[k - 1][1]) / Math.max(1e-6, line[k][1] - line[k - 1][1]),
    );
  });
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
  const risers = risersOf(line, foot, rise, stair.n);
  const cut = (s: number): Cut => {
    const k = pieceAt(far, s),
      a = nodes[k - 1],
      b = nodes[k],
      t = Math.min(1, Math.max(0, (s - far[k - 1]) / (far[k] - far[k - 1] || 1))),
      [nx, ny] = t > 0.999 ? normal(k) : t < 0.001 ? normal(k - 1) : [-way[k - 1][1], way[k - 1][0]];
    return {
      s,
      x: MathUtils.lerp(a[0], b[0], t),
      y: MathUtils.lerp(a[1], b[1], t),
      nx,
      ny,
      line: heightAt(line, s),
      low: Math.min(a[3], b[3]),
      bank: [MathUtils.lerp(banks[k - 1][0], banks[k][0], t), MathUtils.lerp(banks[k - 1][1], banks[k][1], t)],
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
export const flatAt = ({ risers, foot, rise }: Flight, s: number): number =>
  foot + risers.filter((r) => r <= s).length * rise;
export const treadAt = (
  { risers, foot, rise }: Pick<Flight, "foot" | "rise"> & { risers: ArrayLike<number> },
  s: number,
): number => {
  let k = 0;
  while (k < risers.length && risers[k] <= s) k += 1;
  const next = risers[k],
    up = next === undefined ? 0 : Math.max(0, 1 - (next - s) / rules.lip);
  return foot + (k + up) * rise;
};
export const stepsOf = ({ cuts, foot, rise, risers, stair, box }: Flight) => {
  const line = new Float64Array(cuts.length * 3),
    first = cuts[0],
    last = cuts[cuts.length - 1];
  for (let i = 0; i < cuts.length; i++) {
    const { x, y, s } = cuts[i];
    line[3 * i] = x;
    line[3 * i + 1] = y;
    line[3 * i + 2] = s;
  }
  return {
    line,
    foot,
    rise,
    risers: Float64Array.from(risers),
    half: stair.wide / 2,
    box: Float64Array.from(box),
    startX: first.nx,
    startY: first.ny,
    endX: last.nx,
    endY: last.ny,
  };
};
type Steps = ReturnType<typeof stepsOf>;
export const standing = (f: Flight | Steps, x: number, y: number): number | null => {
  if ("cuts" in f) return standing(stepsOf(f), x, y);
  if (x < f.box[0] || y < f.box[1] || x > f.box[2] || y > f.box[3]) return null;
  const { line } = f,
    last = line.length - 3,
    before = (x - line[0]) * f.startY - (y - line[1]) * f.startX,
    behind = (x - line[last]) * f.endY - (y - line[last + 1]) * f.endX;
  let best = Infinity,
    at = 0;
  for (let k = 0; k < last; k += 3) {
    const ax = line[k],
      ay = line[k + 1],
      dx = line[k + 3] - ax,
      dy = line[k + 4] - ay,
      t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
      off = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (off < best) {
      best = off;
      at = MathUtils.lerp(line[k + 2], line[k + 5], t);
    }
  }
  return best > f.half || (at <= line[2] && before < 0) || (at >= line[last + 2] && behind > 0) ? null : treadAt(f, at);
};
