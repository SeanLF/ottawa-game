export interface Latch {
  on: boolean;
  since: number | null;
  was: boolean;
  moved: number;
}
export const carried = (came: boolean, down: boolean, elsewhere: boolean): boolean => down && (came || elsewhere);
export const meant = <T>(was: T | null, down: boolean, now: T): T | null => (down ? (was ?? now) : null);
export const loose: Latch = { on: false, since: null, was: false, moved: -Infinity };
const TAP = 0.35,
  STOPS = 0.35;
export const latch = ({ on, since, was, moved }: Latch, down: boolean, moving: boolean, t: number): Latch => {
  const last = moving ? t : moved;
  if (down)
    return since === null ? { on: true, since: t, was: on, moved: last } : { on: true, since, was, moved: last };
  const stays = since === null ? on : !was && t - since < TAP;
  return { on: stays && t - last < STOPS, since: null, was: false, moved: last };
};
