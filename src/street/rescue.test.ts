import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { sirens } from "../player/calls.ts";
import { table, whoOf } from "../taking/drivers.ts";
import { gives } from "../taking/law.ts";
import { rides } from "../taking/taking.ts";
import traffic from "../traffic/traffic.json" with { type: "json" };
import { calledFor, lampsOf, leads, type Need, nearest, placeOf, rescue, truckFor, walksOff } from "./rescue.ts";

const HIM = { x: 0, y: 0 },
  after = rescue.kinds.ambulance.after,
  need = (of: string, x: number, since: number, sort: Need["sort"] = "hurt"): Need & { of: { name: string } } => ({
    of: { name: of },
    sort,
    x,
    y: 0,
    since,
  });
test("somebody is called once a person has lain there for a while, for whoever has waited longest", () => {
  const all = [need("b", 30, 5), need("a", 60, 0)];
  assert.equal(calledFor(all, [], HIM, {}, after - 1), null);
  assert.equal(calledFor(all, [], HIM, {}, after + 1)?.of.name, "a");
  assert.equal(calledFor([need("far", rescue.sees + 1, 0)], [], HIM, {}, 99), null);
});
test("one is enough for a place, two are out at most, and the next takes a while", () => {
  const out = [{ x: 30, y: 0, sort: "hurt" as const }];
  assert.equal(calledFor([need("beside", 30 + rescue.round - 1, 0)], out, HIM, {}, 99), null);
  assert.equal(calledFor([need("beside", 30 + rescue.round + 1, 0)], out, HIM, {}, 99)?.of.name, "beside");
  assert.equal(calledFor([need("car", 30, 0, "fire")], out, HIM, {}, 99)?.of.name, "car");
  assert.equal(calledFor([need("car", 90, 0, "fire")], [...out, { x: 60, y: 0, sort: "hurt" }], HIM, {}, 99), null);
  assert.equal(calledFor([need("a", 30, 0)], [], HIM, { hurt: 99 - rescue.again + 1 }, 99), null);
  assert.equal(calledFor([need("a", 30, 0)], [], HIM, { fire: 98 }, 99)?.of.name, "a");
});
/** A main street from west to east in three pieces, a side street that comes from the north into its first corner, and one with a single direction that leads away to the south. */
const road = (ends: [number, number], at: number[], lanes: [number, number] = [1, 1], rank = 1) => ({
  ends,
  at,
  lanes,
  rank,
  long: Math.hypot(at[2] - at[0], at[3] - at[1]),
});
const ways = [
  road([1, 2], [0, 0, 100, 0]),
  road([2, 3], [100, 0, 200, 0]),
  road([3, 4], [200, 0, 300, 0]),
  road([5, 2], [100, 150, 100, 0]),
  road([2, 6], [100, 0, 100, -150], [1, 0]),
  road([1, 2], [0, 8, 100, 8], [1, 0], -1),
];
const arms = new Map<number, number[]>();
ways.forEach(({ ends }, k) => {
  for (const e of ends) arms.set(e, [...(arms.get(e) ?? []), k]);
});
test("the nearest road counts, no footpath, and none that is too far", () => {
  assert.deepEqual(nearest(ways, [0, 1, 5], { x: 40, y: 7 }, 40), { way: 0, run: 40, left: 1 });
  assert.deepEqual(nearest(ways, [0, 1], { x: 140, y: -5 }, 40), { way: 1, run: 40, left: -1 });
  assert.equal(nearest(ways, [0, 1], { x: 40, y: 41 }, 40), null);
});
test("the streets it takes hang together, are long enough, and go the way their lanes go", () => {
  for (const left of [1, -1] as const)
    for (const goal of [
      { way: 1, run: 60, left },
      { way: 0, run: 50, left },
    ]) {
      const way = leads(ways, arms, goal, { from: 120, to: 240 }, () => true)!,
        first = way.route[0],
        ends = ([k, forth]: readonly [number, boolean]): [number, number] =>
          forth ? ways[k].ends : [ways[k].ends[1], ways[k].ends[0]];
      assert.equal(way.route.at(-1)![0], goal.way);
      for (let k = 1; k < way.route.length; k += 1) {
        assert.equal(ends(way.route[k - 1])[1], ends(way.route[k])[0]);
        assert.notEqual(way.route[k - 1][0], way.route[k][0]);
      }
      for (const [k, forth] of way.route) assert.ok(ways[k].lanes[forth ? 0 : 1] > 0 && ways[k].rank >= 0);
      const last = way.route.at(-1)!,
        far =
          way.route.slice(0, -1).reduce((sum, [k]) => sum + ways[k].long, 0) -
          way.along +
          (last[1] ? goal.run : ways[goal.way].long - goal.run);
      assert.ok(far >= 120 && far <= 240 && way.along >= 0 && way.along <= ways[first[0]].long, `${far}`);
    }
});
test("it comes on the side of the road where somebody lies, unless it cannot start there", () => {
  const goal = { way: 1, run: 50, left: -1 as const };
  assert.equal(leads(ways, arms, goal, { from: 120, to: 240 }, () => true)!.route.at(-1)![1], true);
  assert.equal(leads(ways, arms, goal, { from: 80, to: 240 }, ([way]) => way === 2)!.route.at(-1)![1], false);
  assert.equal(
    leads(ways, arms, goal, { from: 120, to: 240 }, () => false),
    null,
  );
});
test("two helpers kneel on both sides of somebody, and before a fire they stand apart on the side of the truck", () => {
  const p = { x: 10, y: 5, face: 0.7, room: 0 },
    [a, b] = [0, 1].map((k) => placeOf(p, "hurt", HIM, k));
  assert.ok(
    Math.abs(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) - 1.44) < 0.01 &&
      Math.abs((a.at.x + b.at.x) / 2 - a.sees.x) < 1e-9,
  );
  for (const k of [0, 1]) {
    const { at, sees } = placeOf({ x: 0, y: 0, face: 0, room: 5 }, "fire", { x: 20, y: 0 }, k);
    assert.ok(Math.abs(Math.hypot(at.x, at.y) - 5) < 1e-9 && at.x > 4 && sees.x === 0);
  }
});
test("about half of them walk off by themselves", () => {
  const n = Array.from({ length: 4096 }, (_, own) => own).filter(walksOff).length / 4096;
  assert.ok(Math.abs(n - 0.5) < 0.03);
});
test("both have a driver and a colleague in the clothes of the trade, a siren, lamps, a paint and a line on the bill, and are rare", () => {
  const { kinds, duty } = traffic.cars,
    sum = Object.values(kinds).reduce((a, n) => a + n, 0);
  for (const model of [truckFor("hurt"), truckFor("fire")]) {
    const who = whoOf(model),
      { deed } = rides.takes[model];
    assert.ok(who.clothes && who.along === 1 && table.clothes[who.clothes].bodies.length > 1);
    assert.ok(sirens[model] && deed && gives[deed].charge.endsWith("theft"));
    assert.ok(lampsOf(model) !== lampsOf("police-suv") && lampsOf(model).length % 2 === 0);
    assert.ok(duty[model].share / sum < 0.01 && /^#[0-9a-f]{6}$/.test(duty[model].paint));
  }
  assert.equal(lampsOf("guard-suv"), lampsOf("police-suv"));
});
const LIST = new URL("../../../../grow/page/models/rides/rescue-1.json", import.meta.url);
test("the lamps sit on the models", { skip: !existsSync(LIST) }, () => {
  const all = JSON.parse(readFileSync(LIST, "utf8")) as {
    id: string;
    front: number;
    rear: number;
    wide: number;
    tall: number;
  }[];
  for (const model of [truckFor("hurt"), truckFor("fire")]) {
    const v = all.find((o) => o.id === model)!;
    for (const [x, y, z] of lampsOf(model))
      assert.ok(Math.abs(x) < v.wide / 2 && y < v.tall + 0.05 && z < v.front && z > v.rear - 0.1, model);
  }
});
