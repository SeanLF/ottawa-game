import type { Put } from "./furnish.ts";
import { on, type Plan, type Point, type Segment, type Story } from "./plan.ts";

type Kind = "case" | "mural" | "niche" | "plants";
export interface Panel {
  kind: Kind;
  seg: Segment;
  out: Point;
  number: number;
  deep: boolean;
}
const SHORT = 3.2,
  WIDE = 5.2,
  GAP = 1.1,
  ORDER: Kind[] = ["case", "niche", "mural", "plants"],
  INSIDE = ["shelf_home", "shelf_beauty", "shelf_shoes", "shelf_goods"],
  TRIAL = 0.45,
  ROOM = 1.6,
  DEEP = 3.7,
  DOOR = 0.8,
  STEP = 0.25,
  LEAST = 1.5;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
/** What hangs and stands along the walls of a hall that have no shop: display cases, benches in timber niches, paintings, plants. */
export const panels = (s: Story, plan: Plan): Panel[] => {
  const out: Panel[] = [],
    shut = s.rooms.filter((r) => r.shut),
    doors: Segment[] = shut.flatMap((r) => (r.door ? [r.door] : [])),
    gates = plan.doors.filter((d) => d.level === s.level);
  for (const [ax, ay, bx, by] of [...s.walls, ...shut.flatMap((r) => r.front)]) {
    const long = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / long,
      uy = (by - ay) / long;
    if (long < SHORT) continue;
    for (const side of [1, -1]) {
      const n: Point = [-uy * side, ux * side],
        at = (d: number, off: number): Point => [ax + ux * d + n[0] * off, ay + uy * d + n[1] * off];
      const fits = (d: number) =>
        [TRIAL, 1, ROOM].every((o) => on(s.plates, ...at(d, o))) &&
        doors.every((q) => near(q, ...at(d, 0)) > DOOR) &&
        gates.every((g) => Math.hypot(g.at[0] - at(d, 0)[0], g.at[1] - at(d, 0)[1]) > g.half + 1);
      const runs: [number, number][] = [];
      let begun: number | null = null;
      for (let d = 0.3; d <= long + STEP; d += STEP) {
        const good = d <= long - 0.3 && fits(d);
        if (good && begun === null) begun = d;
        if (!good && begun !== null) {
          runs.push([begun, d - STEP]);
          begun = null;
        }
      }
      for (const [from, to] of runs) {
        const room = to - from,
          many = Math.max(1, Math.round((room + GAP) / (WIDE + GAP))),
          wide = (room - GAP * (many - 1)) / many;
        if (wide < LEAST) continue;
        for (let k = 0; k < many; k += 1) {
          const a = from + k * (wide + GAP),
            deep = [0.1, 0.5, 0.9].every((u) => on(s.plates, ...at(a + wide * u, DEEP))),
            kind = ORDER[out.length % ORDER.length];
          out.push({
            kind: kind === "plants" && !deep ? "niche" : kind,
            seg: [...at(a, 0), ...at(a + wide, 0)],
            out: n,
            number: out.length,
            deep,
          });
        }
      }
    }
  }
  return out;
};
/** The things that stand in front of those walls. */
export const beside = (s: Story, list: readonly Panel[]): Put[] =>
  list.flatMap(({ kind, seg: [ax, ay, bx, by], out, number, deep }) => {
    const long = Math.hypot(bx - ax, by - ay),
      turn = Math.atan2(out[1], out[0]),
      put = (id: string, u: number, off: number, w: number, d: number): Put => ({
        id,
        x: ax + (bx - ax) * u + out[0] * off,
        y: ay + (by - ay) * u + out[1] * off,
        z: s.floor,
        turn,
        r: Math.min(0.75, Math.max(w, d) / 2),
        w,
        d,
      });
    if (kind === "niche") return [put("bench", 0.5, 0.5, 1.8, 0.5)];
    if (kind === "mural") return long > 4 && deep ? [put("bench", 0.5, 1.1, 1.8, 0.5)] : [];
    if (kind === "plants")
      return Array.from(
        { length: Math.max(1, Math.floor(long / 1.9)) },
        (_, k, n = Math.max(1, Math.floor(long / 1.9))) => put("planter", (k + 0.5) / n, 0.72, 1.224, 1.105),
      );
    const n = Math.max(1, Math.floor((long - 0.2) / 1.24));
    return Array.from({ length: n }, (_, k) => put(INSIDE[number % INSIDE.length], (k + 0.5) / n, 0.26, 1.2, 0.4));
  });
