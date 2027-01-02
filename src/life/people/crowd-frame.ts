import { me, uni } from "../../base/core/runtime-globals.ts";
import { aftermath } from "./aftermath.ts";
import { ALONG } from "./crowd-limits.ts";
import type { CrowdState } from "./crowd-state.ts";
import type { Company } from "./instanced-people.ts";
import type { Person, Rush, World } from "./person.ts";
import { AMBLES, bolt, grazes, type Loose } from "./runaway-horses.ts";
import { may } from "./walkability.ts";

interface Needs {
  chance: () => number;
  draw: Company;
  herd: Loose[];
  him: { x: number; y: number; vx: number; vy: number };
  people: Person[];
  world: World;
}

export const crowdFrame = (state: CrowdState, needs: Needs) => {
  const { chance, draw, herd, him, people, world } = needs;
  const { all } = draw;
  const grazesOne = (b: Loose, dt: number): void => {
    const open = (x: number, y: number): boolean => !world.solid(x, y) && may(world, x, y, b.z, b),
      runs = bolt(b, uni.uT.value, dt, open),
      walks = !runs && grazes(b, uni.uT.value, dt, open, chance),
      { acts } = all[b.kind],
      [first, count, beats, pace] = acts[runs ? "gallop" : walks ? "walk" : "stand"],
      z = runs || walks ? world.height(b.x, b.y) : null;
    if (z !== null) b.z = z;
    draw.put(b.kind, b.x, b.y, b.z, b.face - ALONG, 1, [first, count, walks ? (beats * AMBLES) / pace : beats, 0]);
  };
  const followsPlayer = (dt: number): void => {
    const going = dt > 0 ? Math.min(1, 8 / Math.max(8, Math.hypot(me.x - him.x, me.y - him.y) / dt)) / dt : 0;
    him.vx = (me.x - him.x) * going;
    him.vy = (me.y - him.y) * going;
    him.x = me.x;
    him.y = me.y;
  };
  const beginFrame = (dt: number): Rush | null => {
    state.frame += 1;
    draw.begin();
    for (const b of herd) grazesOne(b, dt);
    state.goods?.begin();
    state.pack?.begin();
    const rush = world.rush?.() ?? null;
    state.rule?.begin(people, dt);
    if (state.frame % 60 === 0) aftermath.step(people);
    if (state.rule) aftermath.clear();
    followsPlayer(dt);
    return rush;
  };
  return { beginFrame };
};
