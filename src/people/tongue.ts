import { toss } from "./clothes.ts";
import rows from "./mood.json" with { type: "json" };

const { phrases, speaks, letters, slips, walks } = rows.talk;
interface Spot {
  own: number;
  x: number;
  y: number;
}
/** The line that he reads, and who says it. There is one at a time, as there is one notice. */
export interface Line extends Spot {
  until: number;
}
export const lasts = (says: string): number => says.length / letters;
/** How much somebody's mouth is at it, 0 to 1: with his line until it is said, and in a chat one phrase after another with rests between. */
export const talking = (t: number, p: Spot, chats: boolean, line: Line | null): number => {
  if (line && line.own === p.own && t < line.until && Math.hypot(p.x - line.x, p.y - line.y) < walks)
    return Math.min(1, (line.until - t) / slips);
  if (!chats) return 0;
  const at = t / phrases + toss(p.own, 40),
    beat = Math.floor(at),
    part = (at - beat) * phrases;
  return toss(p.own + 11 * beat, 41) < speaks ? Math.min(1, part / slips, (phrases - part) / slips) : 0;
};
let now: Line | null = null;
/** Somebody says this to him, so his mouth moves. */
export const utters = ({ own, x, y }: Spot, line: string, t: number): void => {
  now = { own, x, y, until: t + lasts(line) };
};
export const uttered = (): Line | null => now;
