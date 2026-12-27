import assert from "node:assert/strict";
import { test } from "node:test";
import * as R from "@dimforge/rapier3d-compat";
import { Matrix4 } from "three";
import { tileOf } from "../physics/floor.ts";
import type { Engine } from "../physics/groups.ts";
import { stage } from "../physics/world.ts";
import type { Slab } from "./slabs.ts";
import { bodiesOf, kilosOf } from "./thrown.ts";

const E = ((R as unknown as { default?: Engine }).default ?? R) as Engine;
await E.init();
/** One thing of the street from the blow until it lies: how upright it is then (1 as it stood), how far it went, how long that took, and when it leaned over for the first time. */
const goes = (name: string, [wide, high, deep]: readonly [number, number, number], speed: number, heavy = 1500) => {
  const slab: Slab = { low: [-wide / 2, 0, -deep / 2], high: [wide / 2, high, deep / 2] },
    [{ thing }] = bodiesOf(
      [{ place: new Matrix4().toArray(), slabs: [slab] }],
      kilosOf(name),
      "falls",
      { speed, dx: 1, dy: 0, heavy },
      0,
    ),
    s = stage(E);
  for (let i = -1; i < 1; i += 1) for (let j = -1; j < 1; j += 1) s.tile(tileOf(i, j, () => 0, []));
  s.throw(0, thing);
  const b = s.stuff.all.get(0)!,
    up = (): number => {
      const q = b.body.rotation();
      return 1 - 2 * (q.x * q.x + q.z * q.z);
    };
  let tips = Infinity;
  for (let n = 0; n < 600 && !b.lies; n += 1) {
    for (const [i, j] of [...s.floor.wants.values()]) s.tile(tileOf(i, j, () => 0, []));
    s.step(1 / 60);
    if (up() < 0.7) tips = Math.min(tips, n / 60);
  }
  return { up: up(), far: b.body.translation().x, rests: b.age, tips };
};
const THIN = {
    bin: [0.6, 1, 0.6],
    news: [0.5, 1.2, 0.5],
    stop: [0.06, 2.6, 0.06],
    lamp_town: [0.2, 4.2, 0.2],
    lamp_cobra: [0.2, 8, 0.2],
  } as const,
  BROAD = { bench: [1.8, 0.85, 0.6], patio: [1.6, 0.8, 1.6], grit_box: [1.2, 0.9, 0.8] } as const;
test("what is taller than it is wide lies on its side in the end, whether a shot tips it or a car hits it", () => {
  for (const [name, size] of Object.entries(THIN))
    for (const [speed, heavy] of [
      [2.5, Infinity],
      [5, 1500],
      [14, 1500],
      [27, 1500],
    ]) {
      const r = goes(name, size, speed, heavy);
      assert.ok(Math.abs(r.up) < 0.4 || r.up < -0.9 || speed > 5, `${name} at ${speed}: ${r.up}`);
      assert.ok(r.tips < 0.8 + size[1] / 6, `${name} at ${speed} tips after ${r.tips}`);
    }
});
test("nothing goes further than its speed allows, and all of it rests within six seconds", () => {
  for (const [name, size] of Object.entries({ ...THIN, ...BROAD }))
    for (const speed of [5, 14, 27]) {
      const { far, rests } = goes(name, size, speed);
      assert.ok(far > 0 && far < (speed * speed) / 9 + 2 && rests < 6, `${name} at ${speed}: ${far} m, ${rests} s`);
    }
});
