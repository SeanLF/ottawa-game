import assert from "node:assert/strict";
import { test } from "node:test";
import street from "../../life/traffic/traffic.json" with { type: "json" };
import motions from "../player/rides.json" with { type: "json" };
import { table } from "./drivers.ts";
import { beside, headway, landing, meant, rides, upset } from "./vehicle-theft.ts";

const me = { x: 0, y: 0, look: 0 };
test("he is offered the ride he looks at, not one behind him or out of reach", () => {
  const ahead = { x: 2.5, y: 0 },
    beside = { x: 0, y: 2.4 },
    behind = { x: -2, y: 0 },
    away = { x: 9, y: 0 };
  assert.equal(meant(me, [beside, behind, ahead, away], 3.2, null), ahead);
  assert.equal(meant(me, [behind, away], 3.2, null), null);
});
test("the offer does not jump between two bikes side by side, nor flicker at the edge of his reach", () => {
  const a = { x: 2, y: 0.3 },
    b = { x: 2, y: -0.25 },
    edge = { x: 3.6, y: 0 };
  assert.equal(meant(me, [a, b], 3.2, a), a);
  assert.equal(meant(me, [edge], 3.2, null), null);
  assert.equal(meant(me, [edge], 3.2, edge), edge);
});
test("the rider starts back, runs after him, shakes a fist and then lets it be", () => {
  const seen = [0.1, 1.5, 6, 60].map((t) => upset(table.tempers.chases, 100, 100 + t));
  assert.deepEqual(
    seen.map((s) => s?.act ?? null),
    ["startle", "jog", "fist", null],
  );
  assert.equal(seen[2]?.since, 100 + table.tempers.chases[0].lasts + table.tempers.chases[1].lasts);
});
test("the rider lands beside the bike on his side, and never in a wall", () => {
  const bike = { x: 0, y: 0, face: 0 };
  assert.ok(landing(bike, { x: 0, y: 2 }, 1, () => true).y > 0.9);
  assert.ok(landing(bike, { x: 0, y: -2 }, 1, () => true).y < -0.9);
  assert.ok(landing(bike, { x: 0, y: 2 }, 1, (_, y) => y < 0.5).y < 0.5);
});
test("every bike of the street can be ridden", () => {
  for (const model of Object.keys(street.bikes.kinds))
    assert.ok(rides.takes[model] && rides.takes[model].ride in motions, model);
});
test("a bike that stands with its nose to a shop window is turned to the open street", () => {
  const shop = (x: number) => x < 2.5;
  assert.equal(
    headway({ x: 0, y: 0, face: 0 }, () => true),
    0,
  );
  assert.equal(headway({ x: 0, y: 0, face: 0 }, shop), Math.PI);
  assert.equal(
    headway({ x: 0, y: 0, face: 0 }, (x) => shop(x) && x > -3),
    Math.PI / 2,
  );
});
test("he gets into a bus at the door next to him, not at its middle", () => {
  const bus = { front: 4.5, rear: -4.7, wide: 2.6 };
  assert.deepEqual(beside({ x: 10, y: 0 }, 1, 0, bus, { x: 13, y: 5 }), { x: 13, y: 1.3 });
  assert.deepEqual(beside({ x: 10, y: 0 }, 1, 0, bus, { x: 30, y: 0 }), { x: 14.5, y: 0 });
});
