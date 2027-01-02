export interface Wall {
  line: Float32Array | readonly number[];
  top: number;
  civic: boolean;
}
export interface Hold {
  x: number;
  y: number;
  turn: number;
  wide: number;
  high: number;
  bay: number;
  storey: number;
  civic: boolean;
}
const REACH = 0.8,
  OFF = 0.12;

export const holdOn = (walls: readonly Wall[], x: number, y: number, wide: number, high: number): Hold | null => {
  let best: Hold | null = null,
    near = REACH;
  for (const {
    line: [ax, ay, bx, by],
    top,
    civic,
  } of walls) {
    const long = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / long,
      uy = (by - ay) / long,
      along = (x - ax) * ux + (y - ay) * uy,
      off = Math.abs((x - ax) * uy - (y - ay) * ux);
    if (off > near || along < 0 || along > long) continue;
    const many = Math.max(1, Math.floor(long / (civic ? 3.3 : 2.8) + 0.5)),
      bay = long / many;
    if (many < 2) continue;
    const s = Math.min(many - 1, Math.max(1, Math.round(along / bay))) * bay,
      first = Math.min(civic ? 4.6 : 3, Math.max(2.5, top - 0.5)),
      usual = civic ? 4.2 : 2.9,
      rest = top - first - 0.7;
    near = off;
    best = {
      x: ax + ux * s + uy * OFF,
      y: ay + uy * s - ux * OFF,
      turn: Math.atan2(uy, ux),
      wide: Math.min(wide, 2 * s, 2 * (long - s)),
      high: Math.min(high, top - 0.3),
      bay,
      storey: rest > 2 ? rest / Math.max(1, Math.floor(rest / usual + 0.5)) : usual,
      civic,
    };
  }
  return best;
};
