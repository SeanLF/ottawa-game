/** What a driver does about somebody who stands in the road. He is asked first, then told, then shouted at with the whole horn. */
export type Fret = "flash" | "horn" | "long";
/** Seconds a patient driver waits for each; the hastiest wait half as long. `behind`: those in the queue do not see him and begin later. */
const AFTER: readonly (readonly [Fret, number])[] = [
    ["long", 9],
    ["horn", 4.5],
    ["flash", 2],
  ],
  BEHIND = 4,
  AGAIN = [2.2, 5.5] as const,
  TIRED = 4;
/** 0.5 for the hastiest, 1 for the most patient. */
const patience = (own: number): number => 0.5 + 0.5 * ((own * 0.7548776662) % 1);
/** What he does now, if anything. `rang`: seconds since he last did something. */
export const frets = (wait: number, rang: number, own: number, behind: boolean): Fret | null => {
  const calm = patience(own),
    has = (wait - (behind ? BEHIND : 0)) / calm;
  if (rang < AGAIN[0] + (AGAIN[1] - AGAIN[0]) * ((own * 0.5698402909 + wait * 0.07) % 1)) return null;
  const does = AFTER.find(([, from]) => has > from)?.[0] ?? null;
  return behind && does === "flash" ? null : does;
};
/** When he has had enough and goes round him, if there is room: before he would sound his horn. */
export const tired = (wait: number, own: number): boolean => wait > TIRED * patience(own);
/** With a free lane beside him nobody waits this long: a moment to see that he stands. */
export const hurries = (own: number): number => 2.4 * patience(own);
/** How far to the left the lanes beside this one lie, his own way only: the one at the kerb first, because he is passed there without going faster. Lane 0 is at the middle of the road. */
export const besides = (lanes: number, n: number, wide: number): number[] => {
  const at = Math.min(n, lanes - 1);
  return [...(at < lanes - 1 ? [-wide] : []), ...(at > 0 ? [wide] : [])];
};
/** In a junction there are no lanes: past him as near as is polite, on the first side with room. */
export const ASIDES: readonly number[] = [-1.8, 1.8, -2.3, 2.3, -2.8, 2.8];
interface Link {
  him?: boolean /** Something stands there and nobody sits in it. */;
  stuck?: boolean;
  by: unknown;
}
const LONGEST = 14;
/** Whether the queue he stands in begins at him, or at what he left there: 0 when not, 1 for the first car, 2 for the one behind it. */
export const queued = (r: Link): number => {
  let one: Partial<Link> | null = r;
  for (let k = 1; k <= LONGEST && one; k += 1) {
    if (one.him || one.stuck) return k;
    one = (one.by ?? null) as Partial<Link> | null;
  }
  return 0;
};
