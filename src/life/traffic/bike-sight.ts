import { apart } from "../../place/ground/roads/junctions.ts";
import type { riders as crowd } from "./cyclists.ts";
import { spot } from "./lane-paths.ts";
import * as steer from "./lane-steering.ts";
import type { Disc, Discs, Ground, Ride, Spot, Walker } from "./ride.ts";
import { CELL } from "./traffic-limits.ts";

interface Needs {
  world: Ground;
  discs: Discs;
  at: Spot;
  riders: Awaited<ReturnType<typeof crowd>>;
}

export const bikeSight = (needs: Needs) => {
  const { world, discs, at, riders } = needs;
  const seen: (steer.Seen & { lead: number; who: unknown })[] = [],
    met: unknown[] = [],
    afoot: (steer.Near & { walks: Walker })[] = [],
    flank: steer.Seen[] = [];
  const meet = (d: number, who: unknown, x: number, y: number, need: number, gain = 0, lead = 0): void => {
    const ex = x - at.x,
      ey = y - at.y,
      along = ex * at.dx + ey * at.dy;
    if (Math.abs(along) > 0.9 || met.includes(who)) return;
    met.push(who);
    seen.push({
      lateral: ey * at.dx - ex * at.dy,
      need,
      gap: Math.max(0.05, d + along - need * 0.6 + gain),
      lead,
      who,
    });
  };
  const notesWalker = (r: Ride, o: Disc, d: number): void => {
    if (o.walks && !met.includes(o) && !apart(o.z - r.z, d)) {
      const ex = o.x - at.x,
        ey = o.y - at.y;
      if (Math.abs(ex * at.dx + ey * at.dy) <= 0.9)
        afoot.push({
          lateral: ey * at.dx - ex * at.dy,
          ahead: d,
          child: (o.walks.kind ?? 0) >= riders.grown,
          walks: o.walks,
        });
    }
  };
  const meetsDisc = (r: Ride, o: Disc, d: number): void => {
    const same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
    notesWalker(r, o, d);
    if (o.who !== r && !apart(o.z - r.z, d))
      meet(
        d,
        o,
        o.x,
        o.y,
        o.r + 0.3 + (o.who ? 0.2 : 0.3),
        Math.max(0, (o.who?.v ?? 0) * same) * 1.4,
        o.who && same > 0.3 ? o.who.v * same : 0,
      );
  };
  const looksAround = (r: Ride, d: number): void => {
    for (const off of steer.LINES)
      if (off && world.solid(at.x - at.dy * off, at.y + at.dx * off))
        seen.push({ lateral: off, need: 0.3, gap: d, lead: 0, who: null });
    for (const q of world.posts(at.x, at.y, 3)) meet(d, q, q.x, q.y, q.r + 0.5);
    for (let i = -1; i < 2; i += 1)
      for (let j = -1; j < 2; j += 1)
        for (let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j); q >= 0; q = discs.next(q))
          meetsDisc(r, discs.all[q], d);
  };
  const looksBeside = (r: Ride, from: number): void => {
    for (let d = -5; d < 0.6; d += 1.4) {
      spot(r.path, Math.max(0, from + d), 1, at);
      for (let i = -1; i < 2; i += 1)
        for (let j = -1; j < 2; j += 1)
          for (
            let q = discs.first(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j);
            q >= 0;
            q = discs.next(q)
          ) {
            const o = discs.all[q],
              ex = o.x - at.x,
              ey = o.y - at.y;
            if (o.who && o.who !== r && o.r > 0.5 && Math.abs(ex * at.dx + ey * at.dy) < 1 && !apart(o.z - r.z, d))
              flank.push({ lateral: ey * at.dx - ex * at.dy, need: o.r + 0.6, gap: 0 });
          }
    }
  };
  const forgets = (): void => {
    seen.length = met.length = afoot.length = flank.length = 0;
  };
  return { seen, afoot, flank, forgets, looksAround, looksBeside };
};
