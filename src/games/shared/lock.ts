/** A target lock: whatever is before him long enough is his. The numbers come from the game that uses it. */
export interface LockRow {
  /** How far beside his aim it may be when it begins, and while it is held, in radians. */ wide: number;
  keeps: number /** Nearer and farther than this there is none, in metres. */;
  near: number;
  far: number /** Seconds until it is locked. */;
  takes: number;
}
export interface Sighted {
  id: number /** How far beside his aim, in radians, and how far away. */;
  off: number;
  far: number;
}
export interface Lock {
  id: number | null;
  held: number;
  on: boolean;
}
export const FREE: Lock = { id: null, held: 0, on: false };
/** It stays with the one it has while that is anywhere near his aim, and otherwise takes the one nearest to it. */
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
/** So many of something, one of which comes back after a while. */
export interface Stock {
  now: number /** Seconds until the next one. */;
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
