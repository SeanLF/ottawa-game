import { KINDS, type Kind } from "../green/kinds.ts";
import table from "./trunks.json" with { type: "json" };

/** A tree as it is drawn. `rise`: how far its crown is lifted over a street. */
export interface Stem {
  kind: number;
  high: number;
  wide: number;
  turn: number;
  rise: number;
}
interface Trunk {
  wide: number;
  low: number;
  rows: readonly (readonly [y: number, x: number, z: number, r: number])[];
}
const trunks = table as unknown as Readonly<Record<Kind, Trunk>>,
  CLEAR = 2.7;
/** One row of a grove as `forest` in green/trees.ts draws it: the same limits for its width and the same lift. */
export const stemOf = (rows: ArrayLike<number>, from: number, kind: number): Stem => {
  const { wide, low } = trunks[KINDS[kind]],
    high = rows[from + 3];
  return {
    kind,
    high,
    wide: Math.min(high * 1.3, Math.max(high / 1.3, rows[from + 4] / wide)),
    turn: rows[from + 5],
    rise:
      rows[from + 6] % 1 && low > 0.12 ? Math.min(3.6, high * 0.34, Math.max(0, (CLEAR - low * high) / (1 - low))) : 0,
  };
};
/** Where the middle of its trunk is at this height over the foot, east and north of it, and how thick the trunk is there; as `body` in green/trees.ts bends it. */
export const stemAt = ({ kind, high, wide, turn, rise }: Stem, up: number): { x: number; y: number; r: number } => {
  const { rows } = trunks[KINDS[kind]],
    tall = (y: number): number => {
      const t = Math.min(1, y / 0.1);
      return y * (high - rise) + rise * t * t * (3 - 2 * t);
    };
  let k = 1;
  while (k < rows.length - 1 && tall(rows[k][0]) < up) k += 1;
  const a = rows[k - 1],
    b = rows[k],
    from = tall(a[0]),
    share = Math.max(0, Math.min(1, (up - from) / Math.max(1e-6, tall(b[0]) - from))),
    at = (c: 1 | 2 | 3): number => (a[c] + (b[c] - a[c]) * share) * wide,
    x = at(1),
    z = at(2),
    c = Math.cos(turn),
    s = Math.sin(turn);
  return { x: x * c - z * s, y: -(x * s + z * c), r: at(3) };
};
