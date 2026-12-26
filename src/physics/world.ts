import type { Start } from "./dolls.ts";
import { dolls, STATES } from "./dolls.ts";
import { floors, type Tile, tileOf } from "./floor.ts";
import { type Engine, PEOPLE } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { type Hull, rides } from "./rides.ts";
import { BONES, FLOATS, HEAD, ROW } from "./wire.ts";

const own = numbers.world, WARMS = 60;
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
      for (const d of people.all.values()) if (d.age === 0) people.shift(d, traffic.frees(d.pieces));
      asks();
      if (people.alive()) {
        const fast = Math.max(traffic.fastest(), people.fastest()), n = Math.min(own.most, Math.max(Math.ceil(all / own.step - 0.05), Math.ceil((fast * all) / own.moves))), each = all / n;
        world.timestep = each;
        for (let k = 1; k <= n; k += 1) { traffic.part(k / n); people.before(each); world.step(); people.after(each, traffic.fastest()); }
      }
      floor.clears([...people.all.values()].map((d) => d.pieces[0].at));
    },
    ends: (): void => { world.free(); },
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
/** Lets somebody fall whom nobody sees: the engine is slow the first time, and that must not be the first hit. */
export const warmed = (R: Engine): void => {
  const s = stage(R), cells = new Float32Array(BONES * 12);
  for (let k = 0; k < cells.length; k += 12) cells[k] = cells[k + 5] = cells[k + 10] = 1;
  for (const i of [-1, 0]) for (const j of [-1, 0]) s.tile(tileOf(i, j, () => 0, []));
  s.hull({ id: 1, form: "car", front: 2, rear: -2, wide: 1.8 });
  s.begin(0, { sort: "Male_Adult", root: { x: 0, y: 0, z: 0, turn: 0, size: 1 }, cells, speed: [0, 0, 0] });
  for (let n = 0; n < WARMS; n += 1) s.step(own.step, [1, n / 6 - 3, 0, 0, 0, 10, 0]);
  s.ends();
};
