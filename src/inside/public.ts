import type * as THREE from "three";
import { company } from "../bodies";
import type { Put } from "./furnish";
import { type Guest, guests, riders } from "./guests";
import type { Plan } from "./plan";
import type { Work } from "./ready";

const FAR = 62, OTHER = 34, SPEED = 0.5, BESIDE = 0.52, SORT = 400;
export interface Public { step: (dt: number, x: number, y: number, z: number, share: number) => void; posts: (x: number, y: number, z: number) => Guest[] }
/** Draws the people who do not walk. They leave when you come too close to their place, as far as the rules say. */
export const visitors = async (scene: THREE.Scene) => {
  const draw = await company(scene, true), { list } = draw, act = (kind: number, name: string, seed: number): number[] => { const [first, count, fps] = list[kind].acts[name]; return [first, count, fps * (0.9 + (seed % 7) * 0.03), (seed * 37) % count]; };
  return function* (plan: Plan, puts: readonly Put[], ready: (p: Public) => void): Work {
    const all: (Guest & { kind: number; own: number; size: number; moves: number[] })[] = [], on = riders(plan).map((r, k) => ({ ...r, kind: (k * 7) % list.length, own: k * 53 + 9, moves: act((k * 7) % list.length, r.act, k) }));
    for (const s of plan.stories) {
      for (const g of guests(s, puts, plan)) { const k = all.length, kind = (k * 11 + (k % 3)) % list.length; all.push({ ...g, kind, own: (k * 97) % 4096, size: 0.94 + ((k * 31) % 10) / 100, moves: act(kind, g.act, k) }); }
      yield "more";
    }
    let near = all, last = [1e9, 1e9, 1e9];
    ready({
      step: (dt, x, y, z, share) => {
        if (Math.hypot(last[0] - x, last[1] - y) > 4 || Math.abs(last[2] - z) > 1) { last = [x, y, z]; near = all.filter((g, k) => ((k * 61) % 100) / 100 < share && Math.hypot(g.x - x, g.y - y) < (Math.abs(g.z - z) < 2.5 ? FAR : OTHER)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, SORT); }
        draw.begin();
        for (const g of near) if (Math.hypot(g.x - x, g.y - y) > 0.4) draw.put(g.kind, g.x, g.y, g.z, g.face, g.size, g.moves, g.own);
        for (const r of on) {
          const { levels: [a, b], low, high } = plan.ramps[r.ramp], from = plan.stories.find((s) => s.level === a)?.floor ?? 0, to = plan.stories.find((s) => s.level === b)?.floor ?? 0, dx = high[0] - low[0], dy = high[1] - low[1], long = Math.hypot(dx, dy);
          r.at = (r.at + (r.side * SPEED * dt) / long + 1) % 1;
          const px = low[0] + dx * r.at + (dy / long) * r.side * BESIDE, py = low[1] + dy * r.at - (dx / long) * r.side * BESIDE;
          if (Math.hypot(px - x, py - y) < FAR) draw.put(r.kind, px, py, from + (to - from) * r.at + 0.02, Math.atan2(dy * r.side, dx * r.side), 1, r.moves, r.own);
        }
      },
      posts: (x, y, z) => near.filter((g) => g.act !== "sit" && Math.abs(g.z - z) < 1.5 && Math.abs(g.x - x) < 2 && Math.abs(g.y - y) < 2),
    });
  };
};
