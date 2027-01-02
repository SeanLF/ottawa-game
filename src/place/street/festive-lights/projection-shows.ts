import table from "./hill.json" with { type: "json" };

export type Season = keyof typeof table.shows;
const { each, fade, shows } = table;
export const reel = (
  season: Season,
  t: number,
): { now: string; next: string; over: number; age: number; fresh: number } => {
  const { scenes } = shows[season],
    at = Math.max(0, t),
    k = Math.floor(at / each),
    age = at - k * each,
    late = age - (each - fade);
  return {
    now: scenes[k % scenes.length],
    next: scenes[(k + 1) % scenes.length],
    over: Math.max(0, late / fade),
    age: age + (k ? fade : 0),
    fresh: Math.max(0, late),
  };
};
export const onWall = (x: number, y: number): { side: number; before: number } => {
  const [fx, fy] = table.front,
    dx = x - table.mid[0],
    dy = y - table.mid[1];
  return { side: -dx * fy + dy * fx, before: dx * fx + dy * fy };
};
export const seen = (x: number, y: number, up: number): boolean => {
  const { side, before } = onWall(x, y);
  return Math.hypot(side, before, up) < table.reach && before > -table.deep;
};
