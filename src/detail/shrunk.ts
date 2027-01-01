export interface Cap {
  scale?: number;
  long?: number;
}
export const shrunk = <K extends string>(
  wide: number,
  high: number,
  kind: K,
  rows: Readonly<Record<K, Cap>>,
): [wide: number, high: number] => {
  const { scale = 1, long = Infinity } = rows[kind],
    by = Math.min(1, scale, long / Math.max(wide, high));
  return [Math.max(1, Math.round(wide * by)), Math.max(1, Math.round(high * by))];
};
const BLOCK = 4;
export const inFours = (wide: number, high: number): [wide: number, high: number] => {
  const near = (v: number): number => Math.max(1, Math.round(v / BLOCK)) * BLOCK;
  return [near(wide), near(high)];
};
