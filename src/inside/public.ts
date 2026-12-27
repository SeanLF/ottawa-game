import type * as THREE from "three";
import { company } from "../people/bodies";
import { uni } from "../core/core";
import { rowOf } from "../people/clothes.ts";
import type { Put } from "./furnish";
import { type Guest, placing, riders } from "./guests";
import { type Plight, panic } from "./panic.ts";
import { due, met, type Island, type Mover, playing, where } from "./islands";
import type { Plan } from "./plan";
import { world } from "../core/world";
import { type Coat, coats, wearOf } from "./coats";
import type { Work } from "./ready";

const FAR = 62,
  OTHER = 34,
  SPEED = 0.5,
  BESIDE = 0.52,
  SORT = 400,
  /** So much more or fewer people and he sees it without a step: the clock was turned. */ TURNED = 0.25;
/** Somebody who has a place in a house, where he is now. */
interface Soul {
  who: object;
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  own: number;
  staff: boolean;
  child: boolean;
  spared: boolean;
  high: boolean;
}
export interface Public {
  /** Everybody near him, also those who run or lie there. */ souls: () => Soul[] /** Brings movements that only a few houses ever need. */;
  learn: (name: string) => Promise<void>;
  here: () => readonly Guest[];
  step: (
    dt: number,
    x: number,
    y: number,
    z: number,
    share: number,
    /** The same for those who are there to eat. */ meals?: number,
  ) => void;
  posts: (x: number, y: number, z: number) => Guest[];
}
/** Draws the people who do not walk. They leave when you come too close to their place, as far as the rules say. */
export const visitors = async (
  scene: THREE.Scene,
  roofed = true,
  /** Who of them works there and wears a coat of the house. */ staff: readonly Coat[] = [],
) => {
  const draw = await company(scene, roofed);
  await Promise.all(
    staff.map((c) => draw.hire(coats[c].body, coats[c].model, { cut: coats[c].cut, wear: wearOf(c) }, c)),
  );
  const { all: everybody, grown } = draw,
    act = (kind: number, name: string, seed: number): number[] => {
      const { acts } = everybody[kind],
        [first, count, fps] = acts[name] ?? acts.stand;
      return [first, count, fps * (0.9 + (seed % 7) * 0.03), (seed * 37) % count];
    };
  /** The row for somebody in fright; it takes over from the one before it. */
  const posed = (g: { kind: number; size: number; moves: number[] }, p: Plight, dt: number): number[] => {
    if (!p.row || p.shown !== p.act) {
      const { acts } = everybody[g.kind],
        [first, count, fps, speed] = acts[p.act] ?? acts.stand,
        old = p.row ?? g.moves,
        beats = speed ? (fps * p.pace) / g.size / speed : fps,
        now = (uni.uT.value * old[2] + old[3]) % old[1];
      p.row = [first, count, beats, (((-p.turned * beats) % count) + count) % count, old[0], old[1], now, 1];
      p.shown = p.act;
    }
    p.row[7] = Math.max(0, p.row[7] - dt * 4);
    return p.row;
  };
  return function* (
    plan: Plan,
    puts: readonly Put[],
    isles: readonly Island[],
    ready: (p: Public) => void,
    given: readonly Guest[] = [],
  ): Work {
    const all: (Guest & { kind: number; own: number; size: number; moves: number[] })[] = [],
      on = riders(plan).map((r, k) => ({
        ...r,
        kind: (k * 7) % grown,
        own: k * 53 + 9,
        moves: act((k * 7) % grown, r.act, k),
      }));
    for (const s of plan.stories) {
      for (const g of [...(yield* placing(s, puts, plan)), ...isles.filter((i) => i.z === s.floor).flatMap(met)]) {
        const k = all.length,
          own = everybody.findIndex((b) => b.id === g.body),
          kind =
            own >= 0
              ? own
              : g.who && everybody.length > grown
                ? grown + (k % (everybody.length - grown))
                : (k * 11 + (k % 3)) % grown;
        all.push({ ...g, kind, own: (k * 97) % 4096, size: 0.94 + ((k * 31) % 10) / 100, moves: act(kind, g.act, k) });
      }
      yield "more";
    }
    yield "more";
    for (const g of given) {
      const k = g.seed ?? all.length,
        own = everybody.findIndex((b) => b.id === g.body),
        kind = own >= 0 ? own : (k * 11 + (k % 3)) % grown;
      all.push({ ...g, kind, own: (k * 97) % 4096, size: 0.94 + ((k * 31) % 10) / 100, moves: act(kind, g.act, k) });
    }
    const round =
      everybody.length > grown
        ? isles.flatMap((i) =>
            playing(i).map((m: Mover, k) => {
              const kind = grown + (k % (everybody.length - grown));
              return {
                m,
                i,
                kind,
                own: k * 131 + Math.round(i.x),
                size: 0.8 + (k % 3) * 0.08,
                moves: m.legs.map((l) => act(kind, l.act, k)),
              };
            }),
          )
        : [];
    let near = all,
      clock = 0,
      last = [1e9, 1e9, 1e9, 0, 0];
    ready({
      step: (dt, x, y, z, share, meals = share) => {
        if (
          Math.hypot(last[0] - x, last[1] - y) > 4 ||
          Math.abs(last[2] - z) > 1 ||
          Math.max(Math.abs(last[3] - share), Math.abs(last[4] - meals)) > TURNED
        ) {
          last = [x, y, z, share, meals];
          near = all
            .filter(
              (g, k) =>
                (g.always || ((k * 61) % 100) / 100 < (g.eats ? meals : share)) &&
                Math.hypot(g.x - x, g.y - y) < (Math.abs(g.z - z) < 2.5 ? FAR : OTHER),
            )
            .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
            .slice(0, SORT);
        }
        clock += dt;
        const { month } = world.get();
        draw.begin();
        for (const g of near) {
          const p = panic.of(g);
          if (p?.gone) continue;
          if (p && p.turned >= 0) {
            draw.put(g.kind, p.x, p.y, p.z + p.high, p.face, g.size, posed(g, p, dt), g.own);
            continue;
          }
          if (due(g.month, month) && Math.hypot(g.x - x, g.y - y) > 0.4)
            draw.put(g.kind, g.x, g.y, g.z, g.face, g.size, g.moves, g.own);
        }
        for (const { m, i, kind, own, size, moves } of round)
          if (Math.abs(i.z - z) < 6 && Math.hypot(i.x - x, i.y - y) < FAR) {
            const p = where(m, clock);
            draw.put(kind, p.x, p.y, p.z, p.face, size, moves[p.leg], own);
          }
        for (const r of on) {
          const {
              levels: [a, b],
              low,
              high,
            } = plan.ramps[r.ramp],
            from = plan.stories.find((s) => s.level === a)?.floor ?? 0,
            to = plan.stories.find((s) => s.level === b)?.floor ?? 0,
            dx = high[0] - low[0],
            dy = high[1] - low[1],
            long = Math.hypot(dx, dy);
          r.at = (r.at + (r.side * SPEED * dt) / long + 1) % 1;
          const px = low[0] + dx * r.at + (dy / long) * r.side * (BESIDE + r.off),
            py = low[1] + dy * r.at - (dx / long) * r.side * (BESIDE + r.off);
          if (Math.hypot(px - x, py - y) < FAR)
            draw.put(
              r.kind,
              px,
              py,
              from + (to - from) * r.at + 0.02,
              Math.atan2(dy * r.side, dx * r.side) + r.turn,
              1,
              r.moves,
              r.own,
              r.look,
            );
        }
      },
      here: () => near.filter((g) => due(g.month, world.get().month) && !panic.of(g)),
      souls: () =>
        near
          .filter((g) => due(g.month, world.get().month) && !panic.of(g)?.gone)
          .map((g) => {
            const { x, y, z, face } = panic.of(g) ?? g,
              { id } = everybody[g.kind];
            return {
              who: g,
              x,
              y,
              z,
              face,
              size: g.size,
              own: g.own,
              staff: g.always === true,
              child: g.who === "child" || g.kind >= grown,
              spared: rowOf(id).spared === true,
              high: id.startsWith("Female"),
            };
          }),
      learn: draw.learn,
      posts: (x, y, z) => {
        const out: Guest[] = [];
        for (const g of near) {
          const p = panic.of(g),
            at = p ?? g;
          if (
            Math.abs(at.x - x) < 2 &&
            Math.abs(at.y - y) < 2 &&
            Math.abs(at.z - z) < 1.5 &&
            (p ? !p.gone && p.does !== "hit" : g.act !== "sit") &&
            due(g.month, world.get().month)
          )
            out.push(p ? { ...g, x: p.x, y: p.y } : g);
        }
        return out;
      },
    });
  };
};
