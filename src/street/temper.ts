export type Fret = "flash" | "horn" | "long";
const AFTER: readonly (readonly [Fret, number])[] = [
    ["long", 9],
    ["horn", 4.5],
    ["flash", 2],
  ],
  BEHIND = 4,
  AGAIN = [2.2, 5.5] as const,
  TIRED = 4;
const patience = (own: number): number => 0.5 + 0.5 * ((own * 0.7548776662) % 1);
export const frets = (wait: number, rang: number, own: number, behind: boolean): Fret | null => {
  const calm = patience(own),
    has = (wait - (behind ? BEHIND : 0)) / calm;
  if (rang < AGAIN[0] + (AGAIN[1] - AGAIN[0]) * ((own * 0.5698402909 + wait * 0.07) % 1)) return null;
  const does = AFTER.find(([, from]) => has > from)?.[0] ?? null;
  return behind && does === "flash" ? null : does;
};
export const tired = (wait: number, own: number): boolean => wait > TIRED * patience(own);
export const hurries = (own: number): number => 2.4 * patience(own);
export const besides = (lanes: number, n: number, wide: number): number[] => {
  const at = Math.min(n, lanes - 1);
  return [...(at < lanes - 1 ? [-wide] : []), ...(at > 0 ? [wide] : [])];
};
export const ASIDES: readonly number[] = [-1.8, 1.8, -2.3, 2.3, -2.8, 2.8];
interface Link {
  him?: boolean;
  stuck?: boolean;
  by: unknown;
}
const LONGEST = 14;
export const queued = (r: Link): number => {
  let one: Partial<Link> | null = r;
  for (let k = 1; k <= LONGEST && one; k += 1) {
    if (one.him || one.stuck) return k;
    one = (one.by ?? null) as Partial<Link> | null;
  }
  return 0;
};
