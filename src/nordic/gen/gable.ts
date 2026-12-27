import type { House } from './style.ts';
import type { Spot, Mesh } from './mesh.ts';
import type { Skin } from './site.ts';
import { sideFrame } from './roof.ts';
import { tintOf } from './slots.ts';
import { inFrame } from './mesh.ts';

const THICK = 0.34;
const TREAD = 0.62;
const PROUD = 0.07;
const LIP = 0.13;
const SHAPED = new Set(['crow', 'curved', 'parapet']);
export const isShaped = (b: House, side: number, slopes: number[]) =>
  SHAPED.has(b.style?.gable ?? '') && !slopes.includes(side) && b.sides[side].face === 'front' && slopes.length > 0;
function half(b: House, wide: number, rise: number): Spot[] {
  const [low, reach] = [b.eaves, wide / 2];
  if (b.style?.gable === 'crow') {
    const count = Math.max(4, Math.round((reach - 0.3) / TREAD));
    const tread = (reach - 0.3) / count;
    return Array.from({ length: count + 1 }, (_, k): Spot[] => {
      const y = low + (Math.min(reach, (k + 1) * tread) / reach) * rise + 0.28;
      return [
        [k * tread, y],
        [Math.min(reach, (k + 1) * tread), y],
      ];
    }).flat();
  }
  if (b.style?.gable === 'curved') {
    const at = (t: number) => {
      if (t <= 0.12) return 0.2;
      if (t <= 0.45) return 0.2 + 0.52 * ((t - 0.12) / 0.33) ** 0.62;
      if (t <= 0.6) return 0.76;
      return 0.82 + 0.34 * Math.sqrt(Math.max(0, 1 - ((1 - t) / 0.4) ** 2));
    };
    const stops = [0, 0.119, 0.121, 0.15, 0.2, 0.26, 0.33, 0.4, 0.45, 0.6, 0.601, 0.62, 0.66, 0.72, 0.8, 0.9, 1];
    return stops.map((t): Spot => [t * reach, low + at(t) * rise]);
  }
  return [
    [0, low + 0.55],
    [0.42, low + 0.55],
    [0.42 + 0.01, low + (0.42 / reach) * rise + 0.36],
    [reach, low + rise + 0.36],
  ];
}
export function gableLine(b: House, side: number): Spot[] {
  const wide = b.sides[side].width;
  const left = half(b, wide, b.roof.rise);
  const right = left.map(([u, y]): Spot => [wide - u, y]).toReversed();
  return [...left, ...right].filter(([u, y], k, all) => !k || Math.hypot(u - all[k - 1][0], y - all[k - 1][1]) > 1e-4);
}
export function addGable(b: House, mesh: Mesh, side: number, skin: Skin, trim: string) {
  const frame = sideFrame(b, side);
  const line = gableLine(b, side);
  const wide = b.sides[side].width;
  const stone = tintOf('cut_stone', trim);
  const inner: Spot[] = [[0, b.eaves - 0.3], ...line, [wide, b.eaves - 0.3]];
  mesh.plate(skin.slot, skin.tint, inner, [], ([u, y]) => inFrame(frame, u, y, -THICK));
  const cap = mesh.quad.bind(mesh, 'cut_stone', stone, frame);
  for (const [k, [u0, y0]] of line.slice(0, -1).entries()) {
    const [u1, y1] = line[k + 1];
    const steep = Math.abs(y1 - y0) > 6 * Math.abs(u1 - u0);
    if (steep) {
      mesh.quad(skin.slot, skin.tint, frame, [u0, y0, 0], [u1, y1, 0], [u1, y1, -THICK], [u0, y0, -THICK]);
      continue;
    }
    cap([u0, y0, PROUD], [u1, y1, PROUD], [u1, y1, -THICK - 0.03], [u0, y0, -THICK - 0.03]);
    cap([u0, y0 - LIP, PROUD], [u1, y1 - LIP, PROUD], [u1, y1, PROUD], [u0, y0, PROUD]);
    cap([u0, y0 - LIP, 0], [u1, y1 - LIP, 0], [u1, y1 - LIP, PROUD], [u0, y0 - LIP, PROUD]);
  }
  for (const [u, way] of [
    [0, 1],
    [wide, -1],
  ] as const) {
    const y = line[way > 0 ? 0 : line.length - 1][1];
    const low = b.eaves - 0.3;
    const four = [
      [u, low, -THICK],
      [u, low, 0],
      [u, y, 0],
      [u, y, -THICK],
    ] as const;
    const [p, q, r, s] = way > 0 ? four : [four[1], four[0], four[3], four[2]];
    mesh.quad(skin.slot, skin.tint, frame, p, q, r, s);
  }
}
