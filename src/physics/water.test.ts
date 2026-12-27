import assert from "node:assert/strict";
import { test } from "node:test";
import * as R from "@dimforge/rapier3d-compat";
import { LIMBS } from "./body.ts";
import { tileOf } from "./floor.ts";
import type { Engine } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import type { Thrown } from "./things.ts";
import { stage } from "./world.ts";

const E = ((R as unknown as { default?: Engine }).default ?? R) as Engine;
await E.init();
const LEVEL = -1,
  wet = (x: number): number | null => (x >= 0 ? LEVEL : null),
  BED = LEVEL - numbers.water.deep;
/** A quay on the west side and water a metre below it on the east side. */
const pool = () => {
  const s = stage(E),
    tells = (i: number, j: number): void => {
      s.tile(tileOf(i, j, () => 0, [], wet));
    };
  for (let i = -2; i < 2; i += 1) for (let j = -1; j < 1; j += 1) tells(i, j);
  return {
    s,
    goes: (seconds: number, each: (t: number) => boolean | undefined = () => {}): void => {
      for (let n = 1; n <= seconds * 60; n += 1) {
        for (const [i, j] of [...s.floor.wants.values()]) tells(i, j);
        s.step(1 / 60);
        if (each(n / 60)) return;
      }
    },
  };
};
const box = (dense: number, kilos: number, half: [number, number, number] = [0.3, 0.5, 0.3], high = 0.6): Thrown => ({
  at: [-1, high, 1],
  boxes: [[0, 0, 0, ...half, 0, 0, 0, 1, 1]],
  kilos,
  speed: [7, 2, 0],
  hit: [-1, high, 1],
  dense,
});
const nose = ({ x, y, z, w }: { x: number; y: number; z: number; w: number }): number => 2 * (x * y + w * z);
test("a bin and a plank float and drift, a hydrant lies on the bed", () => {
  const { s, goes } = pool();
  s.throw(0, box(0.4, 32));
  s.throw(1, { ...box(0.6, 20, [1.2, 0.04, 0.15]), at: [-1, 0.6, -2], hit: [-1, 0.6, -2] });
  s.throw(2, { ...box(5, 90), at: [-1, 0.6, 4], hit: [-1, 0.6, 4] });
  const [bin, plank, hydrant] = [0, 1, 2].map((k) => s.stuff.all.get(k)!);
  goes(8);
  const from = bin.body.translation().x;
  goes(8);
  assert.ok(Math.abs(bin.body.translation().y - LEVEL) < 0.35 && Math.abs(plank.body.translation().y - LEVEL) < 0.1);
  assert.ok(bin.body.translation().x > from + 0.5, "it drifts");
  assert.ok(hydrant.lies && hydrant.body.translation().y < BED + 0.7);
});
test("what falls in from high up comes up again and does not leap out", () => {
  const { s, goes } = pool();
  s.throw(0, box(0.3, 25, [0.3, 0.4, 0.3], 12));
  let low = Infinity,
    leaps = -Infinity;
  const { body } = s.stuff.all.get(0)!;
  goes(12, () => {
    const { y } = body.translation();
    if (y < low) {
      low = y;
      leaps = -Infinity;
    }
    leaps = Math.max(leaps, y);
  });
  assert.ok(
    low < LEVEL - 0.5 && leaps < LEVEL + 0.6 && Math.abs(body.translation().y - LEVEL) < 0.4,
    `${low} ${leaps}`,
  );
});
test("somebody who falls in comes up with his chest and is the city's again after a few seconds, at the height of the water", () => {
  const { s, goes } = pool(),
    cells = new Float32Array(300);
  for (let k = 0; k < 300; k += 12) cells[k] = cells[k + 5] = cells[k + 10] = 1;
  s.begin(0, { sort: "Male_Adult", root: { x: -0.6, y: 0, z: 0, turn: 0, size: 1 }, cells, speed: [5, 1, 0] });
  const d = s.people.all.get(0)!,
    chest = d.pieces[LIMBS.indexOf("chest")].at;
  let deep = 0,
    over = 0;
  goes(12, (t) => {
    deep = Math.min(deep, chest.y - LEVEL);
    over = t;
    return d.state === "lies";
  });
  assert.ok(over < 6 && deep > -1.6 && Math.abs(chest.y - LEVEL) < 0.3, `${over} ${deep} ${chest.y}`);
  assert.equal(d.root.y, LEVEL);
});
test("a car that goes over the edge floats for some seconds, then sinks slowly by the nose until nothing of it is seen", () => {
  const { s, goes } = pool();
  s.skid(0, {
    hull: { form: "car", front: 2.3, rear: -2.3, wide: 1.85 },
    at: [-6, 0, 1],
    turn: 0,
    kilos: 1600,
    speed: [11, 0],
    spin: 0.2,
  });
  let floats = 0,
    gone = 0,
    dips = 0,
    fast = 0;
  goes(40, (t) => {
    const b = s.stuff.all.get(0);
    if (!b) return false;
    const { y } = b.body.translation();
    if (b.wet > 0.2 && y > LEVEL - 1.1) floats += 1 / 60;
    if (b.soaked > 2) {
      dips = Math.min(dips, nose(b.body.rotation()));
      fast = Math.max(fast, -b.body.linvel().y);
    }
    if (!gone && y < LEVEL - 1.6) gone = t;
    return b.lies;
  });
  assert.ok(floats > 4 && gone > 6 && gone < 25 && dips < -0.2 && fast < 1.6, `${floats} ${gone} ${dips} ${fast}`);
});
