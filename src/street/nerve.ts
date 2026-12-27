import { type Kind, SILENT } from "../traffic/alarm.ts";
import table from "./nerves.json" with { type: "json" };

/** What a driver or cyclist does: `starts` is the first fright with both brakes, `leaves` means he stops, gets off and runs, `left` is the ride without him. */
export type Does = "rides" | "starts" | "flees" | "turns" | "stands" | "leaves" | "left";
export type Fleet = keyof typeof table;
type Choice = Exclude<Does, "rides" | "starts" | "left">;
export interface Nerve {
  does: Does;
  since: number;
  heard: number;
  x: number;
  y: number;
  stuck: number /** He only saw a gun, nobody fired: then he does not leave his car, and calms down sooner. */;
  mild: boolean;
}
/** What he can do here and now. Nobody leaves a school bus or a child, and nobody stays in the middle of a junction. */
export interface Can {
  turns: boolean;
  leaves: boolean;
  stands: boolean;
}
export interface Now {
  t: number;
  dt: number;
  own: number;
  news: { x: number; y: number; t: number; kind?: Kind } | null;
  x: number;
  y: number;
  dx: number;
  dy: number;
  v: number;
  can: () => Can /** The turn or the getting off is over. */;
  done: boolean;
}
type Weights = Partial<Record<Choice, number>>;

const FRONT = 0.2,
  BESIDE = 5,
  luck = (own: number, salt: number): number => (own * salt) % 1,
  between = ([a, b]: readonly number[], k: number): number => a + (b - a) * k;
export const calm = (): Nerve => ({ does: "rides", since: -99, heard: -99, x: 0, y: 0, stuck: 0, mild: true });
const pick = (weights: Weights, can: Can, near: boolean, toss: number): Choice => {
  const all = (Object.entries(weights) as [Choice, number][]).filter(
    ([w]) => (w !== "turns" || can.turns) && (w !== "leaves" || (can.leaves && near)) && (w !== "stands" || can.stands),
  );
  let left = toss * all.reduce((a, [, n]) => a + n, 0);
  for (const [w, n] of all) {
    left -= n;
    if (left <= 0) return w;
  }
  return all.at(-1)?.[0] ?? "flees";
};
/** Whether the danger lies before him. Right beside him it counts as behind: then he gets away forward. */
const before = (n: Pick<Nerve, "x" | "y">, { x, y, dx, dy }: Pick<Now, "x" | "y" | "dx" | "dy">): boolean => {
  const ex = n.x - x,
    ey = n.y - y,
    far = Math.hypot(ex, ey);
  return far > BESIDE && ex * dx + ey * dy > FRONT * far;
};
export const next = (was: Nerve, fleet: Fleet, now: Now): Nerve => {
  const row = table[fleet],
    { t, own } = now,
    news = now.news,
    n = news
      ? {
          ...was,
          heard: news.t,
          x: news.x,
          y: news.y,
          mild:
            news.kind !== undefined &&
            (news.kind === "glass" || SILENT.includes(news.kind)) &&
            (was.mild || was.does === "rides"),
        }
      : was,
    far = Math.hypot(n.x - now.x, n.y - now.y);
  const calms = between(n.mild ? row.eases : row.calms, luck(own, 0.4142));
  const to = (does: Does): Nerve => ({ ...n, does, since: t, stuck: 0 }),
    choose = (weights: Weights, salt: number): Nerve =>
      to(pick(weights, now.can(), far < row.near, luck(own + n.heard, salt)));
  switch (n.does) {
    case "rides":
      return news ? to("starts") : n;
    case "starts":
      return t - n.since < between(row.starts, luck(own, 0.7548))
        ? n
        : choose(n.mild ? row.sees : before(n, now) ? row.ahead : row.behind, 0.5698);
    case "flees": {
      const stuck = now.v < 0.4 ? n.stuck + now.dt : 0;
      if (far > row.safe || t - n.heard > calms) return to("rides");
      if (news && !n.mild && before(n, now) && far < row.near) return choose(row.ahead, 0.3247);
      return stuck > row.stuck && far < row.near && !n.mild ? choose(row.jammed, 0.8192) : { ...n, stuck };
    }
    case "stands":
      return t - n.heard > calms
        ? to("rides")
        : news && !n.mild && luck(own + n.heard, 0.2712) < 0.25 && now.can().leaves
          ? to("leaves")
          : n;
    case "turns":
      return now.done ? to("flees") : n;
    case "leaves":
      return now.done ? to("left") : n;
    case "left":
      return n;
  }
};
/** How the fright changes the way he drives. `null` stands for the ordinary numbers. */
export const drives = (
  { does }: Pick<Nerve, "does">,
  fleet: Fleet,
): { pace: number; top: number; pull: number; close: number } | null => (does === "flees" ? table[fleet] : null);
export const halts = ({ does }: Pick<Nerve, "does">): boolean =>
  does === "starts" || does === "stands" || does === "leaves" || does === "left";
