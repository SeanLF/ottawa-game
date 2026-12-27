import { uSeason } from "../winter/season";
import rules from "./rinks.json" with { type: "json" };
import type { Post } from "../core/room";
import type { Point } from "./turn";

export interface Sheet {
  ring: Point[];
  level: number;
  box: [number, number, number, number];
  frost: number;
  posts: Post[];
}
export const sheets = new Set<Sheet>();
export const kept = new Map<string, { box: Sheet["box"]; posts: Post[]; when?: () => boolean }>();
export const frozen: { canal: (x: number, y: number) => number | null } = { canal: () => null };
export const holds = (ring: Point[], x: number, y: number): boolean => {
  let on = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const [ax, ay] = ring[j],
      [bx, by] = ring[k];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
};
export const boxOf = (ring: Point[]): Sheet["box"] => {
  const xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
export const frostOf = (kind: keyof typeof rules.kinds): number =>
  rules.frost[rules.kinds[kind].frost as keyof typeof rules.frost];
/** The canal carries skates before its season opens: the huts and the crowd come later, but ice that looks frozen must not be a pavement. */
export const iceAt = (x: number, y: number): number | null => {
  const snow = uSeason.value.x;
  for (const {
    ring,
    level,
    box: [ax, ay, bx, by],
    frost,
  } of sheets)
    if (snow >= frost && x > ax && x < bx && y > ay && y < by && holds(ring, x, y)) return level;
  return snow >= rules.frost.early ? frozen.canal(x, y) : null;
};
export const barred = (x: number, y: number, room: number): Post[] => {
  const snow = uSeason.value.x,
    out: Post[] = [],
    more = room + rules.round,
    near = ({ posts, box: [ax, ay, bx, by] }: Pick<Sheet, "box" | "posts">) => {
      if (x > ax - more && x < bx + more && y > ay - more && y < by + more)
        for (const p of posts) if (Math.abs(p.x - x) < room && Math.abs(p.y - y) < room) out.push(p);
    };
  for (const s of sheets) if (snow >= s.frost) near(s);
  for (const p of kept.values()) if (p.when?.() ?? true) near(p);
  return out;
};
