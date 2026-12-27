import { windows } from "./rule.ts";

/** One window somewhere in the city: its middle (east, north, up), the way along its wall as whoever stands before it sees it from left to right, and half of its width and height, in metres. */
export interface Pane {
  x: number;
  y: number;
  z: number;
  ax: number;
  ay: number;
  wide: number;
  high: number;
}
/** `u`, `v`: where it was hit first, from its middle. `had`: the kilojoules it took. */
export interface Broken extends Pane {
  /** It is the glass before a shop with a room, not that of its house. */ front?: boolean;
  u: number;
  v: number;
  had: number;
  open: boolean;
  t: number;
  salt: number;
}
const SAME = 0.25;
export const isSame = (a: Pane, b: Pane): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < SAME;
/** Where a line that ends at `at` on its way `way` goes through the plane of a window: how far from there, and where on it from its middle. */
export const through = (
  { x, y, z, ax, ay }: Pane,
  at: readonly [number, number, number],
  way: readonly [number, number, number],
): { far: number; u: number; v: number } | null => {
  const dx = x - at[0],
    dy = y - at[1],
    faces = way[0] * ay - way[1] * ax;
  if (faces > -0.02) return null;
  const far = (dx * ay - dy * ax) / faces;
  return { far, u: way[0] * far * ax + way[1] * far * ay - dx * ax - dy * ay, v: way[2] * far - (z - at[2]) };
};
/** The first hit cracks it, enough of them bring it down, and a hole takes nothing any more. */
export const broken = (
  was: Broken | undefined,
  pane: Pane,
  at: { u: number; v: number },
  much: number,
  t: number,
): Broken => {
  if (was?.open) return was;
  const had = (was?.had ?? 0) + much;
  return {
    ...pane,
    u: was?.u ?? at.u,
    v: was?.v ?? at.v,
    had,
    open: had >= windows.falls,
    t,
    salt: was?.salt ?? Math.abs(Math.sin(pane.x * 12.9898 + pane.y * 78.233 + pane.z * 3.7) * 43.5453) % 1,
  };
};
/** The numbers for the shader, three times four for each pane, in the axes of the scene: see src/crash/panes.glsl.ts. */
export const packed = ({ x, y, z, ax, ay, wide, high, u, v, open, salt }: Broken): number[] => [
  x,
  z,
  -y,
  salt,
  wide,
  high,
  ax,
  -ay,
  u,
  v,
  open ? 2 : 1,
  0,
];

/** A plain wall as src/city/block.ts hands it to its shader: how long, how high its top lies, the ground at its foot and its part, all over the base of its house. */
export interface Plain {
  long: number;
  top: number;
  foot: number;
  part: number;
  seed: number;
  kind: number;
}
export interface Hole {
  from: number;
  to: number;
  low: number;
  high: number;
}
const { floor, max, min, fround } = Math,
  fract = (v: number): number => v - floor(v);
/** hash2 of src/buildings/facade.glsl.ts, close enough for a door. */
const toss = (x: number, y: number): number => {
  const p = [x, y, x].map((v) => fract(fround(v * 0.1031))),
    d = p[0] * (p[1] + 33.33) + p[1] * (p[2] + 33.33) + p[2] * (p[0] + 33.33),
    [a, b, c] = p.map((v) => v + d);
  return fract((a + b) * c);
};
/** The window of a plain wall at a place on it, `u` along and `v` over the base. `today` in src/buildings/facade.glsl.ts draws them by the same rule. Null on the wall, at the wooden doors of homes, and in the upper storeys whose windows only the shader can know, because their numbers come out of the sine of the graphics card. */
export const plainPane = ({ long, top, foot, part, seed, kind }: Plain, u: number, v: number): Hole | null => {
  const home = kind === 1,
    campus = kind > 6,
    glassy = kind === 2 || kind > 8,
    slab = kind === 3 || kind === 7,
    civic = kind > 4 && !glassy && !slab;
  const most = home ? 3 : civic ? 4.6 : 4.2,
    first = min(most, max(2.5, top - 0.5)),
    rest = top - first - 0.7,
    own = min(most, max(2.5, top - foot - 0.5)),
    line = foot + own,
    low = v < line,
    shop = low && !home && !civic && !campus;
  let storey = home ? 2.9 : glassy ? 3.8 : civic ? 4.2 : 3.5;
  if (long < 1.7 || (foot < -50 && v < first) || (!shop && !home && !glassy && !civic)) return null;
  if (rest > 2) storey = rest / max(1, floor(rest / storey + 0.5));
  if (!low && (v > top - 0.7 || rest < 1.6)) return null;
  const aim = shop ? 4.2 + fract(seed) : home ? 2.8 : glassy ? 1.5 : 3.3,
    wide = long / max(1, floor(long / aim + 0.5)),
    bay = floor(u / wide),
    level = low ? 0 : floor((v - first) / storey) + 1,
    base = low ? foot : first + (level - 1) * storey,
    tall = low ? own : storey;
  if (!low && base < line - 0.8) return null;
  const [a, b, c, d] = shop
    ? [0.22, wide - 0.22, 0.45, min(tall - 1.05, 3)]
    : home
      ? [wide / 2 - 0.55, wide / 2 + 0.55, 0.95, tall - 0.5]
      : glassy
        ? [0.03, wide - 0.03, 0, tall - 0.9]
        : [wide / 2 - 0.65, wide / 2 + 0.65, 0.8, tall - 0.7];
  if (home && low && part > -1 && toss(bay + part * 13 + seed, 3 + seed) < 0.4) return null;
  const hole = { from: bay * wide + a, to: bay * wide + b, low: base + c, high: base + d };
  return b - a > 0.3 && u > hole.from && u < hole.to && v > hole.low && v < hole.high ? hole : null;
};
