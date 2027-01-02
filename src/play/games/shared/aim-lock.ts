export interface LockRow {
  wide: number;
  keeps: number;
  near: number;
  far: number;
  takes: number;
}
export interface Sighted {
  id: number;
  off: number;
  far: number;
}
export interface Lock {
  id: number | null;
  held: number;
  on: boolean;
}
export const FREE: Lock = { id: null, held: 0, on: false };
export const locks = (was: Lock, seen: readonly Sighted[], dt: number, row: LockRow): Lock => {
  const fits = (s: Sighted, wide: number): boolean => s.off < wide && s.far > row.near && s.far < row.far,
    same = seen.find((s) => s.id === was.id && fits(s, row.keeps));
  if (same) {
    const held = Math.min(row.takes, was.held + dt);
    return { id: same.id, held, on: held >= row.takes };
  }
  const best = seen
    .filter((s) => fits(s, row.wide))
    .reduce<Sighted | null>((a, b) => (a && a.off <= b.off ? a : b), null);
  return best ? { id: best.id, held: 0, on: false } : FREE;
};
export interface Stock {
  now: number;
  next: number;
}
export interface StockRow {
  many: number;
  back: number;
}
export const full = ({ many, back }: StockRow): Stock => ({ now: many, next: back });
export const refills = (s: Stock, dt: number, { many, back }: StockRow): Stock =>
  s.now >= many
    ? { now: s.now, next: back }
    : s.next > dt
      ? { ...s, next: s.next - dt }
      : { now: s.now + 1, next: back };
export const uses = (s: Stock): Stock | null => (s.now > 0 ? { ...s, now: s.now - 1 } : null);
