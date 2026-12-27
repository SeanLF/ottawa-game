import { glide } from "../../player/glide.ts";
import { HILL, type Hill, near } from "./hill.ts";

/** Somebody on the hill, in its own metres. `way`: the corners he still has to walk to. `face` is measured from down the slides. */
export interface Rider {
  lane: number;
  phase: "waits" | "slides" | "rests" | "walks";
  u: number;
  v: number;
  face: number;
  speed: number;
  left: number;
  way: [u: number, v: number][];
  pace: number;
  loud: boolean;
}
const TOP = -0.55,
  BACK = -1.5,
  OUT = 31,
  RESTS = 1.6,
  WAITS = [1.5, 7],
  STAIRS = 0.62,
  LATE = 0.25;
type Chance = () => number;
const waits = (chance: Chance): number => WAITS[0] + (WAITS[1] - WAITS[0]) * chance();
/** Back up: out of the lanes at the end, along beside them, up the steps, and over the top to a lane where nobody waits. */
const back = (v: number, to: number): Rider["way"] => [
  [OUT, v],
  [OUT, HILL.steps.mid],
  [12, HILL.steps.mid],
  [BACK, HILL.steps.mid],
  [BACK, HILL.lanes[to]],
  [TOP, HILL.lanes[to]],
];
export const riders = (count: number, chance: Chance): Rider[] =>
  Array.from({ length: count }, (_, k): Rider => {
    const lane = k % HILL.lanes.length,
      v = HILL.lanes[lane],
      one = {
        lane,
        u: TOP,
        v,
        face: 0,
        speed: 0,
        left: waits(chance),
        pace: 1.05 + 0.3 * chance(),
        loud: chance() < 0.4,
      };
    if (k < HILL.lanes.length) return { ...one, phase: "waits", way: [] };
    const way = back(v, lane).slice(1 + (k % 3)),
      [u, w] = way.shift() ?? [OUT, v];
    return { ...one, phase: "walks", u: u + (k % 2) * 2, v: w, way };
  });
/** A lane is free when nobody slides or sits in it, and he does not either. */
const free = (all: readonly Rider[], lane: number, taken: number | null): boolean =>
  lane !== taken &&
  !all.some(
    (r) =>
      r.lane === lane &&
      (r.phase === "slides" ||
        r.phase === "rests" ||
        (r.phase === "walks" && Math.abs(r.v - HILL.lanes[lane]) < HILL.half && r.u > 0)),
  );
export const goes = (
  all: readonly Rider[],
  hill: Pick<Hill, "ice" | "out">,
  taken: number | null,
  dt: number,
  chance: Chance,
): void => {
  for (const r of all) {
    if (r.phase === "waits") {
      r.face *= 1 - Math.min(1, dt * 4);
      if ((r.left -= dt) <= 0 && free(all, r.lane, taken))
        Object.assign(r, { phase: "slides", speed: 1.2, u: LATE, face: 0, loud: chance() < 0.4 });
    } else if (r.phase === "slides") {
      const ice = hill.ice(...hill.out(r.u, r.v));
      r.speed = ice ? glide(r.speed, ice, dt) : 0;
      r.u += r.speed * dt;
      if (r.speed <= 0) Object.assign(r, { phase: "rests", left: RESTS, speed: 0 });
    } else if (r.phase === "rests") {
      if ((r.left -= dt) > 0) continue;
      const waiting = new Set(
          all.flatMap((o) =>
            o !== r && (o.phase === "waits" || (o.phase === "walks" && o.way.length < 4)) ? [o.lane] : [],
          ),
        ),
        open = HILL.lanes.map((_, k) => k).filter((k) => !waiting.has(k)),
        to = open.length ? open[Math.floor(chance() * open.length)] : Math.floor(chance() * HILL.lanes.length);
      Object.assign(r, { phase: "walks", lane: to, way: back(r.v, to) });
    } else {
      const [to] = r.way;
      if (!to) {
        Object.assign(r, { phase: "waits", left: waits(chance) });
        continue;
      }
      const du = to[0] - r.u,
        dv = to[1] - r.v,
        far = Math.hypot(du, dv),
        climbs = r.u < 11.5 && r.u > 0 && Math.abs(r.v - HILL.steps.mid) < HILL.steps.half,
        go = r.pace * (climbs ? STAIRS : 1) * dt,
        want = Math.atan2(dv, du),
        turn = Math.atan2(Math.sin(want - r.face), Math.cos(want - r.face));
      if (far <= go) {
        [r.u, r.v] = to;
        r.way.shift();
        continue;
      }
      r.u += (du / far) * go;
      r.v += (dv / far) * go;
      r.face += turn * Math.min(1, dt * 6);
    }
  }
};
/** The lane in which somebody is, if he is in one. */
export const laneAt = (u: number, v: number): number | null => {
  const mid = near(v);
  return u > -0.3 && u < OUT && Math.abs(v - mid) < HILL.half ? HILL.lanes.findIndex((m) => m === mid) : null;
};
