import type * as THREE from "three";
import { company } from "../bodies";
import type { Put } from "./furnish";
import { type Guest, placing, riders } from "./guests";
import { due, met, type Island, type Mover, playing, where } from "./islands";
import type { Plan } from "./plan";
import { world } from "../world";
import { type Coat, coats, wearOf } from "./coats";
import type { Work } from "./ready";

const FAR = 62, OTHER = 34, SPEED = 0.5, BESIDE = 0.52, SORT = 400, /** So much more or fewer people and he sees it without a step: the clock was turned. */ TURNED = 0.25;
export interface Public { here: () => readonly Guest[]; step: (dt: number, x: number, y: number, z: number, share: number, /** The same for those who are there to eat. */ meals?: number) => void; posts: (x: number, y: number, z: number) => Guest[] }
/** Draws the people who do not walk. They leave when you come too close to their place, as far as the rules say. */
export const visitors = async (scene: THREE.Scene, roofed = true, /** Who of them works there and wears a coat of the house. */ staff: readonly Coat[] = []) => {
  const draw = await company(scene, roofed);
  await Promise.all(staff.map((c) => draw.hire(coats[c].body, coats[c].model, { cut: coats[c].cut, wear: wearOf(c) }, c)));
  const { all: everybody, grown } = draw, act = (kind: number, name: string, seed: number): number[] => { const { acts } = everybody[kind], [first, count, fps] = acts[name] ?? acts.stand; return [first, count, fps * (0.9 + (seed % 7) * 0.03), (seed * 37) % count]; };
  return function* (plan: Plan, puts: readonly Put[], isles: readonly Island[], ready: (p: Public) => void, given: readonly Guest[] = []): Work {
    const all: (Guest & { kind: number; own: number; size: number; moves: number[] })[] = [], on = riders(plan).map((r, k) => ({ ...r, kind: (k * 7) % grown, own: k * 53 + 9, moves: act((k * 7) % grown, r.act, k) }));
    for (const s of plan.stories) {
      for (const g of [...(yield* placing(s, puts, plan)), ...isles.filter((i) => i.z === s.floor).flatMap(met)]) { const k = all.length, own = everybody.findIndex((b) => b.id === g.body), kind = own >= 0 ? own : g.who && everybody.length > grown ? grown + (k % (everybody.length - grown)) : (k * 11 + (k % 3)) % grown; all.push({ ...g, kind, own: (k * 97) % 4096, size: 0.94 + ((k * 31) % 10) / 100, moves: act(kind, g.act, k) }); }
      yield "more";
    }
    for (const g of given) { const k = g.seed ?? all.length, own = everybody.findIndex((b) => b.id === g.body), kind = own >= 0 ? own : (k * 11 + (k % 3)) % grown; all.push({ ...g, kind, own: (k * 97) % 4096, size: 0.94 + ((k * 31) % 10) / 100, moves: act(kind, g.act, k) }); }
    const round = everybody.length > grown ? isles.flatMap((i) => playing(i).map((m: Mover, k) => { const kind = grown + (k % (everybody.length - grown)); return { m, i, kind, own: k * 131 + Math.round(i.x), size: 0.8 + (k % 3) * 0.08, moves: m.legs.map((l) => act(kind, l.act, k)) }; })) : [];
    let near = all, clock = 0, last = [1e9, 1e9, 1e9, 0, 0];
    ready({
      step: (dt, x, y, z, share, meals = share) => {
        if (Math.hypot(last[0] - x, last[1] - y) > 4 || Math.abs(last[2] - z) > 1 || Math.max(Math.abs(last[3] - share), Math.abs(last[4] - meals)) > TURNED) { last = [x, y, z, share, meals]; near = all.filter((g, k) => (g.always || ((k * 61) % 100) / 100 < (g.eats ? meals : share)) && Math.hypot(g.x - x, g.y - y) < (Math.abs(g.z - z) < 2.5 ? FAR : OTHER)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, SORT); }
        clock += dt;
        const { month } = world.get();
        draw.begin();
        for (const g of near) if (due(g.month, month) && Math.hypot(g.x - x, g.y - y) > 0.4) draw.put(g.kind, g.x, g.y, g.z, g.face, g.size, g.moves, g.own);
        for (const { m, i, kind, own, size, moves } of round) if (Math.abs(i.z - z) < 6 && Math.hypot(i.x - x, i.y - y) < FAR) { const p = where(m, clock); draw.put(kind, p.x, p.y, p.z, p.face, size, moves[p.leg], own); }
        for (const r of on) {
          const { levels: [a, b], low, high } = plan.ramps[r.ramp], from = plan.stories.find((s) => s.level === a)?.floor ?? 0, to = plan.stories.find((s) => s.level === b)?.floor ?? 0, dx = high[0] - low[0], dy = high[1] - low[1], long = Math.hypot(dx, dy);
          r.at = (r.at + (r.side * SPEED * dt) / long + 1) % 1;
          const px = low[0] + dx * r.at + (dy / long) * r.side * (BESIDE + r.off), py = low[1] + dy * r.at - (dx / long) * r.side * (BESIDE + r.off);
          if (Math.hypot(px - x, py - y) < FAR) draw.put(r.kind, px, py, from + (to - from) * r.at + 0.02, Math.atan2(dy * r.side, dx * r.side) + r.turn, 1, r.moves, r.own, r.look);
        }
      },
      here: () => near.filter((g) => due(g.month, world.get().month)),
      posts: (x, y, z) => near.filter((g) => g.act !== "sit" && due(g.month, world.get().month) && Math.abs(g.z - z) < 1.5 && Math.abs(g.x - x) < 2 && Math.abs(g.y - y) < 2),
    });
  };
};
