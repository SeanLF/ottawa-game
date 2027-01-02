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
export const moves = (was: Touch, x: number, y: number, now: number): [Touch, number] => {
  if (was.does !== "tap") return [was, 0];
  const dx = x - was.x,
    dy = y - was.y;
  if (now - was.since >= RESTS) return [{ ...was, does: "looks" }, 0];
  if (Math.hypot(dx, dy) < SLACK) return [was, 0];
  if (Math.abs(dx) <= Math.abs(dy)) return [{ ...was, does: "looks" }, 0];
  return Math.abs(dx) < SWIPE ? [was, 0] : [{ ...was, does: "turned" }, -Math.sign(dx)];
};
