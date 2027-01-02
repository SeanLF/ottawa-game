import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "../../life/crashes/things.json" with { type: "json" };
import { blown, floated, powers, rules, sneezed, sneezing, still, through } from "./powers.ts";

const flat = () => 0,
  house = (a: number, b: number) => (x: number) => x > a && x < b,
  at = { x: 0, y: 0 };
test("it comes out behind the house it runs into, never inside it", () => {
  for (const thick of [0.4, 6, 20, 40]) {
    const wall = house(1, 1 + thick),
      out = through(wall, flat, at, 0) as number;
    assert.ok(out > 1 + thick && !wall(out), `${thick} m: ${out}`);
  }
});
test("two houses with a gap too narrow to stand in count as one", () => {
  const both = (x: number) => (x > 1 && x < 8) || (x > 8.6 && x < 15),
    out = through(both, flat, at, 0) as number;
  assert.ok(out > 15);
});
test("no way through a house without end, into the river or down a cliff", () => {
  assert.equal(
    through((x) => x > 1, flat, at, 0),
    null,
  );
  assert.equal(
    through(house(1, 9), (x) => (x > 9 ? null : 0), at, 0),
    null,
  );
  assert.equal(
    through(house(1, 9), (x) => (x > 9 ? -6 : 0), at, 0),
    null,
  );
});
test("it rises while it giggles, stays under the top and comes down after", () => {
  let up = 0,
    high = 0;
  for (let t = 0; t < 20; t += 1 / 60) {
    up = floated(up, high, true, 1 / 60);
    high += up / 60;
    assert.ok(high < rules.floats.high + 0.5);
  }
  assert.ok(high > rules.floats.high - 1.5);
  for (let t = 0; t < 20 && high > 0; t += 1 / 60) {
    up = floated(up, high, false, 1 / 60);
    high += up / 60;
    assert.ok(up > -rules.floats.sinks - 0.01);
  }
  assert.ok(high <= 0);
});
test("a sneeze goes forward, not far, and is weaker at the end", () => {
  const [near, far, ...more] = blown(
    [
      { x: 6, y: 0 },
      { x: 2, y: 0.5 },
      { x: -2, y: 0 },
      { x: 0, y: 5 },
      { x: 30, y: 0 },
    ],
    at,
    0,
  );
  assert.equal(more.length, 0);
  assert.equal(near.thing.x, 2);
  assert.ok(near.speed > far.speed && far.speed > 0);
});
test("one sneeze blows once and the next one has to wait", () => {
  still();
  powers.sneeze = 0;
  let blows = 0,
    t = 0;
  while (powers.sneeze !== null && t < 9) {
    if (sneezed(1 / 60)) blows += 1;
    t += 1 / 60;
  }
  assert.equal(blows, 1);
  assert.ok(t > rules.sneezes.builds + rules.sneezes.rests);
  assert.deepEqual(sneezing(null), { ah: 0, choo: 0 });
});
test("no street lamp, shelter or signal falls from a sneeze, but a bin and a news box do", () => {
  const things = raw.things as Record<string, { holds: number; deed: string }>;
  for (const [name, { holds, deed }] of Object.entries(things))
    if (deed === "signal" || name === "shelter" || name === "hydrant") assert.ok(holds > rules.sneezes.holds, name);
  for (const name of ["bin", "news", "stop", "bench"]) assert.ok(things[name].holds <= rules.sneezes.holds, name);
});
