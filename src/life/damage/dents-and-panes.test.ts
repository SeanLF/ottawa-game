import assert from "node:assert/strict";
import { test } from "node:test";
import {
  breaks,
  type Car,
  costOf,
  cracks,
  dents,
  glazed,
  type Harm,
  models,
  type Pane,
  pierced,
  rim,
  rows,
  shards,
  struck,
} from "./dents-and-panes.ts";

const SEDAN = { front: 2.71, rear: -2.47, wide: 2.17, tall: 1.54 },
  FRONT: Pane = { low: [-0.73, 1.03, 0.44], high: [0.73, 1.42, 1.11] },
  BACK: Pane = { low: [-0.72, 1.08, -1.56], high: [0.72, 1.41, -1.15] },
  LEFT: Pane = { low: [0.71, 1.01, -0.12], high: [0.82, 1.43, 0.78] },
  RIGHT: Pane = { low: [-0.82, 1.01, -0.12], high: [-0.71, 1.43, 0.78] },
  PANES = [FRONT, BACK, LEFT, RIGHT],
  deep = (h: ReturnType<typeof struck>): number => Math.max(0, ...(h?.dents ?? []).map((d) => Math.hypot(...d.push)));
test("a blow lands on the side it comes from", () => {
  assert.deepEqual(
    [0, Math.PI, Math.PI / 2, -Math.PI / 2].map((a) => {
      const { left, ahead, end } = rim(SEDAN, a);
      return [Math.sign(Math.round(left * 100)), Math.sign(Math.round(ahead * 100)), end];
    }),
    [
      [0, 1, "front"],
      [0, -1, "rear"],
      [1, 0, null],
      [-1, 0, null],
    ],
  );
});
test("a touch leaves a car as it was, and a harder blow a deeper dent, never deeper than the most", () => {
  assert.equal(struck(undefined, SEDAN, PANES, { from: 0, into: 1 }), undefined);
  const all = [3, 6, 12, 40].map((into) => deep(struck(undefined, SEDAN, PANES, { from: 1.5, into })));
  assert.deepEqual(
    [...all].sort((a, b) => a - b),
    all,
  );
  assert.ok(all[0] > 0 && all[3] <= rows.deep.most + 1e-9);
});
test("blows add up, and only the worst dents are kept", () => {
  let one = struck(undefined, SEDAN, PANES, { from: 0, into: 4 });
  const first = deep(one);
  one = struck(one, SEDAN, PANES, { from: 0, into: 4 });
  assert.ok(deep(one) > first);
  for (let k = 0; k < 40; k += 1) one = struck(one, SEDAN, PANES, { from: k * 0.7, into: 3 + (k % 9) });
  assert.ok((one?.dents.length ?? 0) <= rows.most && deep(one) <= rows.deep.most + 1e-9);
});
test("a hard blow in front breaks the window there and not the one behind, and lets the bumper hang", () => {
  const soft = struck(undefined, SEDAN, PANES, { from: 0, into: 5 }),
    hard = struck(undefined, SEDAN, PANES, { from: 0.1, into: 14 });
  assert.equal(soft?.panes, 0);
  assert.equal(soft?.loose.front, 0);
  assert.equal((hard?.panes ?? 0) & 3, 1);
  assert.equal(hard?.loose.front, -1);
  assert.equal(hard?.loose.rear, 0);
});
test("many lesser blows shake the bumper loose too", () => {
  let one = struck(undefined, SEDAN, PANES, { from: Math.PI, into: 7 });
  assert.equal(one?.loose.rear, 0);
  for (let k = 0; k < 2; k += 1) one = struck(one, SEDAN, PANES, { from: Math.PI, into: 7 });
  assert.notEqual(one?.loose.rear, 0);
});
test("a bullet breaks the window it goes through and no other", () => {
  assert.equal(pierced(undefined, PANES, [0.77, 1.2, 0.3])?.panes, 4);
  assert.equal(pierced(undefined, PANES, [0.88, 0.6, 0.3]), undefined);
  const had = pierced(undefined, PANES, [0, 1.2, 0.8]);
  assert.equal(pierced(had, PANES, [0, 1.2, 0.8]), had);
});
test("a car that looks north is hit on its left from the west", () => {
  models.set("sedan", { shell: SEDAN, panes: PANES });
  const car: Car = { x: 100, y: 50, z: 70, model: "sedan", face: Math.PI / 2 },
    ride: Car = { x: 100, y: 50, z: 70, model: "sedan", dx: 0, dy: 1 };
  dents(car, { x: 96, y: 50 }, 8);
  assert.ok((car.harm?.dents[0].at[0] ?? 0) > 0.8);
  assert.ok((car.harm?.dents[0].push[0] ?? 0) < 0);
  assert.equal(breaks(ride, [99.23, 50.3, 71.2]), true);
  assert.equal(ride.harm?.panes, 4);
  assert.equal(shards.splice(0).length, 1);
  assert.equal(breaks(ride, [99.23, 50.3, 71.2]), false);
  assert.equal(shards.length, 0);
});
test("two pieces of glass are two windows, whatever number their corners have", () => {
  const places = [0, 1, 0, 1, 1, 0, 1, 2, 0, 1, 1, 0, 1, 2, 0, 0, 2, 0, 5, 1, 0, 6, 1, 0, 6, 2, 0, 0, 0, 0],
    { panes, of } = glazed(places, (k) => k < 9, [0, 1, 2, 0, 4, 5, 6, 7, 8]);
  assert.equal(panes.length, 2);
  assert.deepEqual([...of], [1, 1, 1, 1, 1, 1, 2, 2, 2, 0]);
  assert.deepEqual([FRONT, BACK, LEFT].map(cracks), [true, false, false]);
});
test("a vehicle costs from $800 to $9,000, and more harm never costs less", () => {
  let harm: Harm | undefined,
    had = 0;
  assert.equal(costOf(undefined, 1), rows.costs.least);
  for (let k = 0; k < 40; k += 1) {
    harm = struck(harm, SEDAN, PANES, { from: k * 0.7, into: 3 + k * 0.5 });
    const now = costOf(harm, k);
    assert.ok(now >= had && now >= rows.costs.least && now <= rows.costs.most, `${k}: ${had} then ${now}`);
    had = now;
  }
  assert.equal(had, rows.costs.most);
});
