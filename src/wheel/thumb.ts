/** What one finger does on the wheel: a tap takes, a quick push sideways turns the page, a finger that rests or slides slowly looks. */
export const RESTS = 220;
const SLACK = 10,
  SWIPE = 36;
type Does = "tap" | "looks" | "turned";
export interface Touch {
  x: number;
  y: number;
  since: number;
  does: Does;
}
export const begins = (x: number, y: number, since: number): Touch => ({ x, y, since, does: "tap" });
/** The touch after it came here, and the pages that it turns by. */
export const moves = (was: Touch, x: number, y: number, now: number): [Touch, number] => {
  if (was.does !== "tap") return [was, 0];
  const dx = x - was.x,
    dy = y - was.y;
  if (now - was.since >= RESTS) return [{ ...was, does: "looks" }, 0];
  if (Math.hypot(dx, dy) < SLACK) return [was, 0];
  if (Math.abs(dx) <= Math.abs(dy)) return [{ ...was, does: "looks" }, 0];
  return Math.abs(dx) < SWIPE ? [was, 0] : [{ ...was, does: "turned" }, -Math.sign(dx)];
};
