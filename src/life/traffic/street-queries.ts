import { offSegment } from "../../base/core/solid-volume.ts";
import { apart, type Gate, type Mover } from "../../place/ground/roads/junctions.ts";
import type { Net } from "../../place/ground/roads/road-network.ts";
import { kerbs } from "../../place/street/street-life/kerb.ts";
import type { On } from "../../place/street/street-life/tickets.ts";
import type { Box } from "../public-transport/bus-sightlines.ts";
import type { Counts, Discs, Ride, Walker, Way } from "./ride.ts";
import { CELL, GRID } from "./traffic-limits.ts";

interface Needs {
  ways: Way[];
  near: Map<string, Set<number>>;
  discs: Discs;
  net: Net;
}
export const streetQueries = ({ ways, near, discs, net }: Needs) => {
  const signsAt = new Map(
    (net.stops ?? []).filter(([, , light]) => light === -1).map(([way, end, , before]) => [way * 2 + end, before]),
  );
  const lay = (
    x: number,
    y: number,
    z: number,
    r: number,
    who: Ride | Box | null,
    walks: Walker | null = null,
    him = false,
    stuck = false,
  ) => {
    const d = discs.add(x, y);
    d.x = x;
    d.y = y;
    d.z = z;
    d.r = r;
    d.who = who;
    d.walks = walks;
    d.him = him;
    d.stuck = stuck;
  };
  const free = (x: number, y: number, r: number) => {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1)
      for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j += 1)
        for (let q = discs.first(i, j); q >= 0; q = discs.next(q)) {
          const o = discs.all[q];
          if (Math.hypot(o.x - x, o.y - y) < r + o.r) return false;
        }
    return true;
  };
  const taken = (
    m: Mover,
    g: Gate,
    x: number,
    y: number,
    s: number,
    spare: number,
    counts: Counts,
    left: number,
  ): boolean => {
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (let q = discs.first(Math.floor(x / CELL) + i, Math.floor(y / CELL) + j); q >= 0; q = discs.next(q)) {
          const o = discs.all[q];
          if (
            o.who !== null &&
            o.who !== m &&
            !apart(o.z - m.z, s - m.s) &&
            Math.hypot(o.x - x, o.y - y) < o.r + m.wide / 2 + spare &&
            counts(o.who, g, left)
          )
            return true;
        }
    return false;
  };
  const limit = (x: number, y: number): number | null => {
    let best = 12,
      pace: number | null = null;
    for (const k of near.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? []) {
      const w = ways[k];
      if (w.rank < 0) continue;
      for (let q = 2; q < w.at.length; q += 2) {
        const d = offSegment(w.at, x, y, q - 2);
        if (d < best) {
          best = d;
          pace = w.pace;
        }
      }
    }
    return pace;
  };
  const streets = (x: number, y: number, dx: number, dy: number): On[] =>
    [...(near.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? [])].flatMap((k): On[] => {
      const w = ways[k];
      let best: { d: number; right: number; cos: number; s: number } | null = null;
      for (let q = 2; q < w.at.length; q += 2) {
        const ax = w.at[q - 2],
          ay = w.at[q - 1],
          ux = w.at[q] - ax,
          uy = w.at[q + 1] - ay,
          l = Math.hypot(ux, uy) || 1,
          t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l / l)),
          d = Math.hypot(x - ax - ux * t, y - ay - uy * t);
        if (d < 14 && (!best || d < best.d))
          best = {
            d,
            right: ((x - ax) * uy - (y - ay) * ux) / l,
            cos: (ux * dx + uy * dy) / l,
            s: w.far[q / 2 - 1] + l * t,
          };
      }
      if (!best || Math.abs(best.right) < best.d - 0.5) return [];
      const goes = best.cos > 0.85 ? 1 : best.cos < -0.85 ? -1 : 0,
        line = goes ? signsAt.get(k * 2 + (goes > 0 ? 1 : 0)) : undefined,
        left = goes > 0 ? w.long - best.s : best.s;
      return [{ street: w, right: best.right, goes, sign: line === undefined || left < line ? null : left - line }];
    });
  const kerb = (x: number, y: number, within: number, wide: number): ReturnType<typeof kerbs> => {
    const i = Math.floor(x / GRID),
      j = Math.floor(y / GRID);
    return kerbs(
      ways,
      new Set([-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => [...(near.get(`${i + a},${j + b}`) ?? [])]))),
      { x, y },
      within,
      wide,
    );
  };
  return { limit, streets, kerb, taken, free, lay };
};
