import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { busModels } from "../../life/public-transport/bus-takeover.ts";
import { fallbackModel } from "../../life/traffic/detailed-car-rules.ts";
import { isBoat } from "../../place/nature/water/boat-rules.ts";
import { housed, stood } from "../../place/street/street-life/parking.ts";
import { WORKS_LIST } from "../../place/street/street-life/works.ts";
import { behindIt, inView, mayGo, type Sort, type Stay, table } from "./despawn-rules.ts";
import { rides } from "./vehicle-theft.ts";

const me = { x: 0, y: 0, look: 0, lift: 0 },
  stay = (x: number, since: number, sort: Sort = "took"): Stay => ({ sort, since, thing: { x, y: 0 } });
const { far, after, most } = table.sorts.took,
  OLD = after + 1;
test("what he left goes only when it is far away, out of view, and he left it long ago", () => {
  const gone = stay(-far - 1, 0);
  assert.deepEqual(mayGo([gone], me, OLD), [gone]);
  assert.deepEqual(mayGo([stay(-far + 1, 0)], me, OLD), [], "too near");
  assert.deepEqual(mayGo([stay(-far - 1, 0)], me, after - 1), [], "too soon");
  assert.deepEqual(mayGo([stay(far + 1, 0)], me, OLD), [], "he looks at it");
});
test("of too many the oldest goes that he does not see, and never one before his eyes or beside him", () => {
  const seen = stay(70, 0),
    beside = stay(-5, 1),
    old = stay(-90, 2),
    rest = Array.from({ length: most - 2 }, (_, k) => stay(-90, 3 + k)),
    all = [...rest, beside, seen, old];
  assert.equal(all.length, most + 1);
  assert.deepEqual(
    mayGo(
      all.filter((s) => s !== old),
      me,
      20,
    ),
    [],
  );
  const crowded = mayGo(all, me, 20);
  assert.deepEqual(crowded, [old]);
});
test("his own car stays for good, and what cyclists dropped is counted apart", () => {
  assert.deepEqual(mayGo([stay(-9000, 0, "own")], me, 1e6), []);
  assert.deepEqual(
    mayGo(
      [
        ...Array.from({ length: most }, () => stay(-90, 0)),
        ...Array.from({ length: table.sorts.lies.most }, () => stay(-90, 0, "lies")),
      ],
      me,
      1,
    ),
    [],
  );
});
test("from the air he sees all around him, but not to the end of the city", () => {
  assert.ok(inView({ ...me, lift: 50 }, { x: -150, y: 0 }));
  assert.ok(!inView(me, { x: -150, y: 0 }));
  assert.ok(!inView({ ...me, lift: 50 }, { x: -1500, y: 0 }));
});
test("only a car that waits right behind it in the same lane counts as held up, not one at a red light", () => {
  const car = { x: -8, y: 0.4, dx: 1, dy: 0, wait: 5, stuck: true },
    on = (more: Partial<typeof car>): number => behindIt({ x: 0, y: 0 }, [{ ...car, ...more }]).length;
  assert.equal(on({}), 1);
  for (const no of [{ wait: 1 }, { y: 4 }, { x: 8 }, { stuck: false }]) assert.equal(on(no), 0, JSON.stringify(no));
});
const RIDES = new URL("../../../builder/page/models/rides/", import.meta.url),
  list = (name: string): { list: { id: string }[] } => ({
    list: JSON.parse(readFileSync(new URL(`${name}.json`, RIDES), "utf8")) as { id: string }[],
  });
test("every ride he can take has a garage that draws it when he gets off", {
  skip: !existsSync(new URL("rescue-1.json", RIDES)),
}, () => {
  const street = {
      list: [
        "index",
        "school-1",
        "police-1",
        "rescue-1",
        "decorated-1",
        WORKS_LIST,
        "bikes-2",
        "helmets",
        "motorcycle-1",
        "apron-2",
      ]
        .flatMap((n) => list(n).list)
        .concat(busModels, { id: "pickup" }),
    },
    depot = list("machines-4"),
    stable = list("drawn-1"),
    rounds = list("small-4").list.map((v) => v.id);
  assert.equal(housed([street], "plough"), null);
  assert.equal(housed([street, null, undefined], "plough"), null);
  assert.ok(fallbackModel(list("index").list as unknown as Parameters<typeof fallbackModel>[0], "pickup"));
  for (const model of Object.keys(rides.takes))
    if (model !== "horse" && !isBoat(model) && !rounds.includes(model))
      assert.ok(housed([street, depot, stable], model), model);
});
const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`),
  box = { front: 2, rear: -2, wide: 1.8 };
test("a car on a slope stands along it, with all its wheels on the ground", () => {
  const climbs = stood((x) => x * 0.1, { x: 10, y: 0, z: 1, face: 0 }, box),
    rolls = stood((_, y) => y * 0.1, { x: 0, y: 0, z: 0, face: 0 }, box);
  near(climbs.ahead[1] / climbs.ahead[0], 0.1);
  near(climbs.z, 1);
  near(climbs.up[0], -0.0995);
  near(rolls.ahead[1], 0);
  near(rolls.left[1], 0.0995);
  near(rolls.up[2], 0.0995);
});
test("beside the edge of a wall it stays level", () => {
  const { ahead, up, z } = stood((x) => (x > 0.5 ? 4 : 0), { x: 0, y: 0, z: 0, face: 0 }, box);
  near(ahead[1], 0);
  near(up[1], 1);
  near(z, 0);
});
