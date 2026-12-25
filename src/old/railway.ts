import type { Spot } from "../houses/outline.ts";
import rail from "./railway.json" with { type: "json" };

type Height = (x: number, y: number) => number | null;
interface Side { /** Metres from the line, above 0 on its left. */ off: number; /** The nearest place on it, and the way to the left. */ px: number; py: number; nx: number; ny: number }
const CELL = 128, { line, wide: WIDE, strip, shore } = rail, cells = new Map<string, number[]>(), key = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
for (let k = 1; k < line.length; k += 1) {
  const [[ax, ay], [bx, by]] = [line[k - 1], line[k]];
  for (let i = Math.floor((Math.min(ax, bx) - WIDE) / CELL); i <= Math.floor((Math.max(ax, bx) + WIDE) / CELL); i += 1) for (let j = Math.floor((Math.min(ay, by) - WIDE) / CELL); j <= Math.floor((Math.max(ay, by) + WIDE) / CELL); j += 1) cells.set(`${i},${j}`, [...(cells.get(`${i},${j}`) ?? []), k]);
}
const beside = (x: number, y: number): Side | null => {
  let best: Side | null = null;
  for (const k of cells.get(key(x, y)) ?? []) {
    const [ax, ay] = line[k - 1], ex = line[k][0] - ax, ey = line[k][1] - ay, l = Math.hypot(ex, ey), t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (l * l))), px = ax + ex * t, py = ay + ey * t, off = Math.hypot(x - px, y - py) * (ex * (y - ay) - ey * (x - ax) < 0 ? -1 : 1);
    if (Math.abs(off) < (best ? Math.abs(best.off) : WIDE)) best = { off, px, py, nx: -ey / l, ny: ex / l };
  }
  return best;
};
/** Does the line or its strip touch this block? */
export const railed = (i: number, j: number): boolean => cells.has(`${i},${j}`);
/** Is this on the ground of the railway? */
export const onRailway = (x: number, y: number): boolean => { const s = beside(x, y); return s !== null && Math.abs(s.off) < strip; };
/** The ground without the bank of the highway: as high as its two sides, and even between them. */
export const levelled = (height: Height): Height => (x, y) => {
  const z = height(x, y), side = z === null ? null : beside(x, y);
  if (z === null || !side) return z;
  const left = height(side.px + side.nx * WIDE, side.py + side.ny * WIDE), right = height(side.px - side.nx * WIDE, side.py - side.ny * WIDE);
  if (left === null || right === null) return z;
  const t = (side.off + WIDE) / (2 * WIDE), flat = right + (left - right) * t * t * (3 - 2 * t), away = Math.hypot(x - shore.at[0], y - shore.at[1]), dry = Math.max(0, Math.min(1, (away - shore.reach + 40) / 40)), low = Math.max(flat, shore.least);
  return (z > low ? low : z) * (1 - dry) + flat * dry;
};
/** The places along the line, `apart` metres from one to the next. */
export const along = (apart: number): Spot[] => line.slice(1).flatMap(([bx, by], k) => { const [ax, ay] = line[k], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / apart)); return Array.from({ length: n }, (_, q): Spot => [ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n]); });
const n = (v: number): string => v.toFixed(2), pieces = line.slice(1).map((b, k) => `vec4(${[...line[k], ...b].map(n).join()})`), streets = rail.crossings.map(([, x, y, dx, dy]) => `vec4(${[x, y, dx, dy].map((v) => n(Number(v))).join()})`);
/** The strip of the railway for a shader, in place of `real`: weeds, cinders, sleepers and two rails, and the streets that cross it. Needs EARTH of src/old/shader.ts. */
export const RAILWAY = `
const vec4 lineR[${pieces.length}] = vec4[${pieces.length}](${pieces.join()}); const vec4 crossR[${streets.length}] = vec4[${streets.length}](${streets.join()});
vec4 railwayO(vec2 p, float px, vec3 grass) {
  float laneR = -99.0; vec2 outR = vec2(0.0); for (int k = 0; k < ${pieces.length}; k++) strollO(p, lineR[k].xy, lineR[k].zw, ${n(strip)}, laneR, outR);
  float off = ${n(strip)} - laneR; if (laneR < -1.0) return vec4(0.0);
  float mid = noise2(p * 0.7), rough = noise2(p * 3.1), fine = mix(0.5, noise2(p * 29.0), 1.0 - smoothstep(0.02, 0.10, px)), s = dot(p, vec2(-outR.y, outR.x));
  vec3 c = mix(oldEarth(p, px), grass, 0.25 + 0.7 * smoothstep(0.36, 0.56, fbm(p * 0.15 + 17.0)));
  c = mix(c, mix(vec3(0.060, 0.054, 0.048), vec3(0.150, 0.132, 0.112), 0.5 * mid + 0.5 * fine), (1.0 - smoothstep(1.7, 3.4 + 1.2 * mid, off)) * 0.92);
  float tie = fract(s / 0.64), wood = (1.0 - smoothstep(1.24, 1.30 + px, off)) * box1(0.30, 0.70, tie, px / 0.64 + 0.03) * (1.0 - smoothstep(0.10, 0.4, px)); c = mix(c, mix(vec3(0.105, 0.080, 0.058), vec3(0.200, 0.165, 0.128), noise2(vec2(floor(s / 0.64) * 3.7, off * 9.0))), wood * (0.75 + 0.25 * rough));
  float iron = 1.0 - smoothstep(0.034, 0.040 + px * 0.6, abs(off - 0.7175)); c = mix(c, vec3(0.235, 0.215, 0.195), iron * min(1.0, 0.07 / max(px, 0.001)));
  for (int k = 0; k < ${streets.length}; k++) { vec2 q = p - crossR[k].xy, d = crossR[k].zw; float side = abs(q.x * d.y - q.y * d.x), run = abs(dot(q, d)); if (run < 40.0 && side < 6.0) { float lane = 4.6 - side; c = mix(c, mix(oldRoad(p, lane, vec2(d.y, -d.x), px), vec3(0.235, 0.215, 0.195), iron * 0.9), smoothstep(-0.1, 0.4, lane + 0.8 * (rough - 0.5))); } }
  return vec4(c, smoothstep(-1.0, 2.0, laneR + 2.0 * (mid - 0.5)));
}`;
