export interface Sight {
  x: number;
  y: number;
  look: number;
  frame: number;
}
export const MOVE = 0.3,
  TURN = Math.PI / 180,
  FRAMES = 6;
const wrapped = (turn: number): number =>
  Math.abs(((((turn + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI);
export const askAgain = (last: Sight | null, now: Sight): boolean =>
  last === null ||
  now.frame - last.frame >= FRAMES ||
  Math.hypot(now.x - last.x, now.y - last.y) >= MOVE ||
  wrapped(now.look - last.look) >= TURN;
