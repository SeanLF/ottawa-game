export interface Latch {
  on: boolean;
  since: number | null;
  was: boolean;
  moved: number;
}
/** A key that means one thing in the air and another on the ground keeps its first meaning until he lets go. */
export const carried = (came: boolean, down: boolean, elsewhere: boolean): boolean => down && (came || elsewhere);
/** What a key meant when it went down, for as long as it is held: the trigger that gave the car gas does not make him fly once he is out of it. */
export const meant = <T>(was: T | null, down: boolean, now: T): T | null => (down ? (was ?? now) : null);
export const loose: Latch = { on: false, since: null, was: false, moved: -Infinity };
const TAP = 0.35,
  STOPS = 0.35;
/** Running needs one tap: it stays on until he stops or taps again. Whoever holds the button down runs as long as he holds it. */
export const latch = ({ on, since, was, moved }: Latch, down: boolean, moving: boolean, t: number): Latch => {
  const last = moving ? t : moved;
  if (down)
    return since === null ? { on: true, since: t, was: on, moved: last } : { on: true, since, was, moved: last };
  const stays = since === null ? on : !was && t - since < TAP;
  return { on: stays && t - last < STOPS, since: null, was: false, moved: last };
};
