import { CELL, HALF, me, name } from "../core/core";
import { constrained, quality } from "../detail/settings";
import limits from "../visit/limits.json";
import { drops, type Eye, farFrom, flight, type Rule, type Spot, takes, worth } from "../draw/reach";
import type { Block } from "./block";
import { nearest, sourced } from "./sourced";
import { cellsWithin, NEAR, withNeighbours } from "../page/curtain";

const ROUND = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ],
  NEXT = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  AGAIN = 6000,
  FULL = 24,
  CLOSE = 420,
  STROLL = 3;
interface Ways {
  raise: (i: number, j: number, was?: Block) => Promise<Block>;
  raze: (b: Block) => void;
  goal: () => Spot | null;
  speed: () => [vx: number, vy: number];
  covered: () => boolean;
}
export const growth = (blocks: Map<string, Block>, { raise, raze, goal, speed, covered }: Ways) => {
  const busy = new Map<string, number>(),
    sour = new Map<string, number>();
  const away = ({ i, j }: Pick<Block, "i" | "j">): number => farFrom(i * CELL + HALF, j * CELL + HALF, me, goal());
  const cellOf = (key: string): [number, number] => {
    const [i, j] = key.split(",").map(Number);
    return [i, j];
  };
  /** The blocks around him, and around the place where he will be in a moment, unless the city is too small for both. `wider`: what stands is kept so many metres farther out than it is asked for, or a step to and fro builds it again. */
  const needed = (wider = 0): Set<string> => {
    const to = goal() ?? me,
      [vx, vy] = speed(),
      soon = limits.lookAheadSeconds,
      far = NEAR + wider;
    return new Set(
      [
        ...cellsWithin(to.x, to.y, far, CELL),
        ...(covered() || constrained() || quality().reach < NEAR
          ? []
          : cellsWithin(to.x + vx * soon, to.y + vy * soon, far, CELL)),
      ].map(([i, j]) => name(i, j)),
    );
  };
  const rule = (need: Set<string>): Rule<string> => {
    const { forget, blocks: most } = quality();
    const known = new Map<string, number>();
    return {
      away: (key) => {
        const had = known.get(key);
        if (had !== undefined) return had;
        const [i, j] = cellOf(key),
          far = away({ i, j });
        known.set(key, far);
        return far;
      },
      need: (key) => need.has(key),
      forget,
      most,
      gap: CELL,
    };
  };
  let took = 0;
  /** While the view turns, only blocks close by are fetched. */
  const grow = (rests = true, spread = false): void => {
    const { reach, forget } = quality();
    if (busy.size >= (covered() ? FULL : 5)) return;
    const to = goal() ?? me,
      here = [Math.floor(to.x / CELL), Math.floor(to.y / CELL)],
      edge = new Map<string, [number, number]>(),
      [vx, vy] = speed(),
      eye: Eye = { x: me.x, y: me.y, vx, vy, look: me.look },
      idle = spread && rests && busy.size === 0 && Math.hypot(vx, vy) < STROLL;
    if (!covered() && flight.swift) return;
    const first = nearest(here[0], here[1]);
    edge.set(name(...first), first);
    const hereCells = cellsWithin(to.x, to.y, NEAR, CELL);
    const need = needed(),
      law = rule(need),
      others = [...new Set([...blocks.keys(), ...busy.keys()])];
    if (covered()) for (const [i, j] of withNeighbours(hereCells)) edge.set(name(i, j), [i, j]);
    for (const key of need) edge.set(key, cellOf(key));
    for (const [a, b] of ROUND) edge.set(name(here[0] + a, here[1] + b), [here[0] + a, here[1] + b]);
    if (spread && !constrained())
      for (const t of blocks.values()) for (const [a, b] of NEXT) edge.set(name(t.i + a, t.j + b), [t.i + a, t.j + b]);
    let best: [string, [number, number]] | null = null,
      least = Infinity;
    const last = rests || covered() ? Infinity : CLOSE;
    for (const [key, [i, j]] of edge) {
      if (
        !sourced(i, j) ||
        blocks.has(key) ||
        busy.has(key) ||
        (sour.get(key) ?? 0) > performance.now() ||
        away({ i, j }) > last
      )
        continue;
      const urgent = need.has(key),
        distance = away({ i, j });
      if (!urgent && !covered() && !spread) continue;
      const v =
        urgent || covered()
          ? distance + (urgent ? 0 : reach)
          : worth(i * CELL + HALF, j * CELL + HALF, eye, goal(), reach, forget, idle);
      if (v < least && takes(law, others, key)) [best, least] = [[key, [i, j]], v];
    }
    if (!best) return;
    const [key, c] = best,
      from = performance.now();
    busy.set(key, 1);
    raise(...c)
      .then(
        (t) => {
          took = performance.now() - from;
          blocks.set(key, t);
        },
        (e) => {
          console.warn("piece failed", key, String(e));
          sour.set(key, performance.now() + AGAIN);
        },
      )
      .finally(() => busy.delete(key));
    if (covered() || !spread) grow(rests);
  };
  const again = (t: Block): void => {
    const key = name(t.i, t.j);
    if (busy.has(key)) return;
    busy.set(key, 1);
    raise(t.i, t.j, t)
      .then(
        (next) => {
          if (blocks.get(key) !== t) {
            raze(next);
            return;
          }
          raze(t);
          blocks.set(key, next);
        },
        (e) => {
          console.warn("piece not redone", key, String(e));
        },
      )
      .finally(() => busy.delete(key));
  };
  return {
    busy,
    grow,
    again,
    took: () => took,
    failed: (i: number, j: number) => sour.has(name(i, j)),
    forget: () => {
      for (const key of drops(rule(needed(limits.keepWider)), [...blocks.keys()])) {
        const t = blocks.get(key);
        if (t) raze(t);
        blocks.delete(key);
      }
    },
  };
};
