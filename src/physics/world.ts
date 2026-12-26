import type { Start } from "./dolls.ts";
import { dolls, STATES } from "./dolls.ts";
import { floors, type Tile } from "./floor.ts";
import { type Engine, PEOPLE } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { type Hull, rides } from "./rides.ts";
import { HEAD, FLOATS, ROW } from "./wire.ts";

const own = numbers.world;
/** All that falls and rolls. It knows nothing of the page, so the worker and the tests run the same one. */
export const stage = (R: Engine) => {
  const world = new R.World({ x: 0, y: -own.gravity, z: 0 }), floor = floors(R, world), traffic = rides(R, world), people = dolls(R, world, floor.height);
  world.numSolverIterations = own.turns;
  world.integrationParameters.erp = own.eases;
  const asks = (): void => { for (const d of people.all.values()) if (d.state === "falls") { const p = d.pieces[0].at, v = d.bodies[0].linvel(); floor.needs(p.x, p.z, v.x * 0.5, v.z * 0.5); } };
  return {
    people, floor, traffic,
    tile: (t: Tile): void => { floor.put(t); },
    hull: (h: Hull): void => { traffic.shape(h); },
    begin: (slot: number, start: Start): void => { if (!people.all.size) traffic.clears(); if (people.alive() < numbers.dolls.alive || people.all.has(slot)) people.begin(slot, start); },
    drop: people.drop,
    /** Goes on for `dt` seconds, in as many small steps as what moves fastest needs. */
    step: (dt: number, list: ArrayLike<number> = []): void => {
      const all = Math.min(dt, own.longest);
      if (all <= 0) return;
      traffic.moves(list, all);
      asks();
      if (people.alive()) {
        const fast = Math.max(traffic.fastest(), people.fastest()), n = Math.min(own.most, Math.max(Math.ceil(all / own.step - 0.05), Math.ceil((fast * all) / own.moves))), each = all / n;
        world.timestep = each;
        for (let k = 1; k <= n; k += 1) { traffic.part(k / n); people.before(each); world.step(); people.after(each); }
      }
      floor.clears([...people.all.values()].map((d) => d.pieces[0].at));
    },
    /** Everybody as he is drawn: what becomes of him, the spot he is drawn from, and his bones. */
    write: (out: Float32Array): void => {
      out.fill(0, 0, FLOATS);
      for (const [slot, d] of people.all) {
        const o = (slot % PEOPLE) * ROW, { x, y, z, turn, size } = d.root;
        out.set([STATES.indexOf(d.state) + 1, x, y, z, turn, size, d.pieces[1].at.y, d.age], o);
        people.write(d, out, o + HEAD);
      }
      people.clears();
    },
  };
};
export type Stage = ReturnType<typeof stage>;
