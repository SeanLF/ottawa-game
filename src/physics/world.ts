import type { Start } from "./dolls.ts";
import { dolls, STATES } from "./dolls.ts";
import { floors, type Tile, tileOf } from "./floor.ts";
import { type Engine, PEOPLE } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { posts } from "./posts.ts";
import { type Hull, rides } from "./rides.ts";
import { type Kick, type Skid, skids } from "./skids.ts";
import { type Box, type Thrown, things, under } from "./things.ts";
import { BONES, FLOATS, HEAD, ROW, THING_ROW, THINGS_AT } from "./wire.ts";

const own = numbers.world,
  WARMS = 60,
  /** The body of a car as a box: how high its middle is over the road, and half its height. */ CABIN = {
    at: 0.72,
    half: 0.5,
  };
/** All that falls and rolls. It knows nothing of the page, so the worker and the tests run the same one. */
export const stage = (R: Engine) => {
  const world = new R.World({ x: 0, y: -own.gravity, z: 0 }),
    floor = floors(R, world),
    traffic = rides(R, world),
    people = dolls(R, world, floor.height, floor.water),
    stuff = things(R, world, floor.height, floor.water),
    stands = posts(R, world),
    cars = skids(R, world, floor.height, floor.water);
  world.numSolverIterations = own.turns;
  world.integrationParameters.erp = own.eases;
  /** A car goes over the edge: from there on it is a thing like others, heavy in front, and fills with water. */
  const plunges = (): void => {
    for (const [slot, { body, hull, kilos }] of cars.over()) {
      const { x, y, z } = body.translation(),
        turn = body.rotation(),
        v = body.linvel(),
        spin = body.angvel(),
        { dense, fills, nose } = numbers.water.car,
        half = (hull.front - hull.rear) / 4,
        mid = (hull.front + hull.rear) / 2,
        part = (to: number, share: number): Box => [
          mid + to * half,
          CABIN.at,
          0,
          half,
          CABIN.half,
          hull.wide / 2,
          0,
          0,
          0,
          1,
          share,
        ];
      cars.drop(slot);
      stuff.begin(
        slot,
        { at: [x, y, z], boxes: [part(1, nose), part(-1, 1 - nose)], kilos, speed: [0, 0, 0], hit: [x, y, z], dense },
        { over: fills, nose },
      );
      const one = stuff.all.get(slot)!.body;
      one.setRotation(turn, true);
      one.setLinvel(v, true);
      one.setAngvel(spin, true);
    }
  };
  /** Nothing fell or slid for a while, so nothing is known of where the traffic was. */
  const rests = (): void => {
    if (!people.all.size && !stuff.all.size && !cars.all.size) traffic.clears();
  };
  const asks = (): void => {
    for (const d of people.all.values())
      if (d.state === "falls") {
        const p = d.pieces[0].at,
          v = d.bodies[0].linvel();
        floor.needs(p.x, p.z, v.x * 0.5, v.z * 0.5);
      }
    for (const { body, lies, reach } of stuff.all.values())
      if (!lies) {
        const p = body.translation(),
          v = body.linvel();
        floor.needs(...under(p.x, p.z, v.x * 0.4, v.z * 0.4, reach));
      }
    for (const { body, lies } of cars.all.values())
      if (!lies) {
        const p = body.translation(),
          v = body.linvel();
        floor.needs(...under(p.x, p.z, v.x * 0.4, v.z * 0.4, 3));
      }
  };
  return {
    people,
    floor,
    traffic,
    stuff,
    stands,
    cars,
    tile: (t: Tile): void => {
      floor.put(t);
    },
    hull: (h: Hull): void => {
      traffic.shape(h);
    },
    begin: (slot: number, start: Start): void => {
      rests();
      if (people.alive() < numbers.dolls.alive || people.all.has(slot)) people.begin(slot, start);
    },
    drop: people.drop,
    throw: (slot: number, thing: Thrown): void => {
      rests();
      stuff.begin(slot, thing);
    },
    leave: (slot: number): void => {
      stuff.drop(slot);
      cars.drop(slot);
    },
    skid: (slot: number, car: Skid): void => {
      rests();
      stuff.drop(slot);
      cars.begin(slot, car);
    },
    kick: (slot: number, by: Kick): void => {
      cars.kick(slot, by);
    },
    /** Goes on for `dt` seconds, in as many small steps as what moves fastest needs. */
    step: (dt: number, list: ArrayLike<number> = [], standing: ArrayLike<number> = []): void => {
      const all = Math.min(dt, own.longest);
      if (all <= 0) return;
      traffic.moves(list, all);
      for (const d of people.all.values()) if (d.age === 0) people.shift(d, traffic.frees(d.pieces));
      stands.stand(standing);
      stuff.shifts(traffic.frees);
      asks();
      if (people.alive() || stuff.alive() || cars.alive()) {
        const fast = Math.max(traffic.fastest(), people.fastest(), cars.fastest()),
          n = Math.min(own.most, Math.max(Math.ceil(all / own.step - 0.05), Math.ceil((fast * all) / own.moves))),
          each = all / n;
        world.timestep = each;
        for (let k = 1; k <= n; k += 1) {
          traffic.part(k / n);
          people.before(each);
          stuff.before(each);
          cars.before(each);
          world.step();
          people.after(each, traffic.fastest());
          stuff.after(each);
          plunges();
          cars.after(each);
        }
      }
      floor.clears([
        ...[...people.all.values()].map((d) => d.pieces[0].at),
        ...[...stuff.all.values(), ...cars.all.values()].map((b) => b.body.translation()),
      ]);
    },
    ends: (): void => {
      world.free();
    },
    /** Everybody as he is drawn: what becomes of him, the spot he is drawn from, and his bones. */
    write: (out: Float32Array): void => {
      out.fill(0, 0, FLOATS);
      for (const [slot, d] of people.all) {
        const o = (slot % PEOPLE) * ROW,
          { x, y, z, turn, size } = d.root;
        out.set([STATES.indexOf(d.state) + 1, x, y, z, turn, size, d.pieces[1].at.y, d.age], o);
        people.write(d, out, o + HEAD);
      }
      stuff.write(out, THINGS_AT, THING_ROW);
      cars.write(out, THINGS_AT, THING_ROW);
      people.clears();
      stuff.clears();
      cars.clears();
    },
  };
};
/** Lets somebody fall whom nobody sees: the engine is slow the first time, and that must not be the first hit. */
export const warmed = (R: Engine): void => {
  const s = stage(R),
    cells = new Float32Array(BONES * 12);
  for (let k = 0; k < cells.length; k += 12) cells[k] = cells[k + 5] = cells[k + 10] = 1;
  for (const i of [-1, 0]) for (const j of [-1, 0]) s.tile(tileOf(i, j, () => 0, []));
  s.hull({ id: 1, form: "car", front: 2, rear: -2, wide: 1.8 });
  s.throw(0, {
    at: [0.6, 0.5, 0.8],
    boxes: [[0, 0, 0, 0.3, 0.5, 0.3, 0, 0, 0, 1, 1]],
    kilos: 30,
    speed: [4, 0, 0],
    hit: [0.3, 0.4, 0.8],
  });
  s.begin(0, { sort: "Male_Adult", root: { x: 0, y: 0, z: 0, turn: 0, size: 1 }, cells, speed: [0, 0, 0] });
  s.skid(1, {
    hull: { form: "car", front: 2, rear: -2, wide: 1.8 },
    at: [-4, 0, 3],
    turn: 0.4,
    kilos: 1500,
    speed: [4, 1],
    spin: 1,
  });
  for (let n = 0; n < WARMS; n += 1) s.step(own.step, [1, n / 6 - 3, 0, 0, 0, 10, 0]);
  s.ends();
};
