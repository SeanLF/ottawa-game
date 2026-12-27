export interface Bulk {
  x: number;
  y: number;
  r: number;
}
const ROW = 8,
  BODY: ReadonlySet<number> = new Set([0, 1, 2, 3, 4, 5, 6, 7, 13, 14]),
  HEDGE: ReadonlySet<number> = new Set([5, 6, 14]),
  LOW = 0.35,
  DREAM = 1,
  TODAY = 2;

export const bulks = ({ rows, count }: { rows: Float32Array; count: number }, dream: boolean): Bulk[] => {
  const out: Bulk[] = [];
  for (let k = 0; k < count; k += 1) {
    const [x, y, , high, wide, packed, code] = rows.subarray(k * ROW, k * ROW + ROW),
      whole = Math.floor(code),
      kind = whole % 16,
      when = Math.floor(whole / 16);
    if (!BODY.has(kind) || high < LOW || when === (dream ? TODAY : DREAM)) continue;
    const deep = HEDGE.has(kind) ? Math.min(wide, (code - whole) * 8) : wide,
      many = Math.max(1, Math.ceil(wide / Math.max(deep, 0.4) - 0.01)),
      turn = -((packed % 256) / 256) * Math.PI * 2;
    for (let q = 0; q < many; q += 1) {
      const s = ((q + 0.5) / many - 0.5) * wide;
      out.push({ x: x + Math.cos(turn) * s, y: y + Math.sin(turn) * s, r: 0.42 * Math.max(deep, 0.4) });
    }
  }
  return out;
};
