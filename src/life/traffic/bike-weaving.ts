import { cellOf } from "../../base/core/spatial-hash-cells.ts";
import { apart, nextGate } from "../../place/ground/roads/junctions.ts";
import type { Net } from "../../place/ground/roads/road-network.ts";
import type { horns } from "../../place/street/street-life/horns.ts";
import type { riders as crowd } from "./cyclists.ts";
import { spot } from "./lane-paths.ts";
import * as steer from "./lane-steering.ts";
import type { Disc, Discs, Ground, Ride, Spot, Walker } from "./ride.ts";
import { CELL, GRID } from "./traffic-limits.ts";

interface Needs {
  signs: Map<number, number[]>;
  net: Net;
  lit: () => boolean;
  green: (k: number, dx: number, dy: number, t: number) => boolean;
  world: Ground;
  discs: Discs;
  at: Spot;
  nose: Spot;
  riders: Awaited<ReturnType<typeof crowd>>;
  noise: ReturnType<typeof horns>;
}

export const bikeWeaving = (needs: Needs) => {
  const { signs, net, lit, green, world, discs, at, nose, riders, noise } = needs;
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
  const haltsAtLamps = (r: Ride, d: number, t: number, halt: number): number => {
    let stop = halt;
    for (const l of signs.get(cellOf(Math.floor(at.x / GRID), Math.floor(at.y / GRID))) ?? []) {
      const [x, y, q] = net.lights[l];
      if (
        !r.gates.some((g) => g.light === l) &&
        Math.hypot(nose.x - x, nose.y - y) >= q &&
        Math.hypot(at.x - x, at.y - y) < q &&
        !green(l, nose.dx, nose.dy, t) &&
        d > (r.v * r.v) / 9
      )
        stop = Math.max(0.1, d - 0.8);
    }
    return stop;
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
  const looksAhead = (r: Ride, t: number, from: number): number => {
    const gate = nextGate(r),
      line = gate ? gate.a - from : Infinity;
    let halt = line < 14 ? Math.max(0.1, line) : 99;
    for (let d = 0.6, k = nose.k; d <= Math.min(12, 6 + r.v * 1.6); d += 1.2) {
      k = spot(r.path, from + d, k, at).k;
      if (halt === 99 && lit()) halt = haltsAtLamps(r, d, t, halt);
      looksAround(r, d);
    }
    return halt;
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
  const choosesLine = (r: Ride, t: number, halt: number) => {
    const gaps = steer.flanked(steer.free(seen), flank, r.off);
    const goal = halt < 99 ? steer.nearest(r.off) : steer.line(gaps, r.off),
      look = steer.peeks(r.off, steer.LINES[goal], gaps[steer.nearest(r.off)], t - r.turned);
    if (look && goal !== r.goal) {
      r.peek = look;
      r.turned = t;
    }
    r.goal = goal;
    r.calm = steer.calm(afoot, r.off);
    r.gap = Math.min(halt, steer.room(gaps, r.off, r.goal));
    const next = seen.find((o) => o.gap === r.gap);
    r.lead = next?.lead ?? 0;
    r.by = (next?.who as { who?: unknown } | null)?.who ?? null;
    return gaps[0];
  };
  const ringsBell = (r: Ride, t: number): void => {
    const heard = afoot.filter((o) => Math.abs(o.lateral) < 1.3);
    if (heard.length) {
      r.rang = t;
      noise.bell(r);
      for (const { walks } of heard) walks.shy = { x: r.x, y: r.y, dx: r.dx, dy: r.dy, left: 2.5 };
    }
  };
  const weave = (r: Ride, t: number) => {
    const from = r.s + r.front;
    seen.length = met.length = afoot.length = flank.length = 0;
    spot(r.path, from, 1, nose);
    const halt = looksAhead(r, t, from);
    looksBeside(r, from);
    const ahead = choosesLine(r, t, halt);
    if (steer.rings(ahead, r.v, r.lead, t - r.rang)) ringsBell(r, t);
  };
  return { weave };
};
