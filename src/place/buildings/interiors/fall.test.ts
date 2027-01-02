import assert from "node:assert/strict";
import { test } from "node:test";
import { clearOf, rideAt } from "../../../base/core/body-collision.ts";
import { type Him, jumped, leapsIn, moved, stood, type Try, walkOf } from "../../../checks/leap.ts";
import { planOf } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { whole } from "./mall.ts";
import type { Plan, Point, Story } from "./plan.ts";
import { railingsOf } from "./railings.ts";

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  JUMP = 1.22,
  TRAINED = 2.16,
  served = await fetch(`${HOME}/indoor`).then(
    (r) => (r.ok ? (r.json() as Promise<Plan>) : null),
    () => null,
  ),
  mall = served && whole(served),
  railed = [
    ...HALLS.map((h): [string, Plan] => [h.id, planOf(h)]),
    ...(mall ? [["mall", mall] satisfies [string, Plan]] : []),
  ].filter(([, plan]) => railingsOf(plan).length > 0);
const said = (all: readonly Try[]): string[] =>
  all.map(
    (t) => `${t.kind} at ${t.at.map((v) => v.toFixed(2))}: ${t.ends}, ${t.from.toFixed(2)} to ${t.to.toFixed(2)}`,
  );

test("the halls with a railing are the nature museum and the mall", {
  skip: !mall && "the data server is away",
}, () => {
  assert.deepEqual(
    railed.map(([name]) => name),
    ["nature", "mall"],
  );
});
for (const [name, plan] of railed)
  for (const high of [JUMP, TRAINED]) {
    const all = leapsIn(plan, high),
      open = all.filter((t) => t.open);
    test(`${name}: walking at a railing stops him, every time`, () => {
      assert.ok(all.length > 100, `${all.length}`);
      assert.deepEqual(said(all.filter((t) => t.walked)), []);
    });
    test(`${name}: a jump of ${high} m takes him over every railing that is lower all across his body`, () => {
      assert.ok(open.length > 100, `${open.length}`);
      assert.deepEqual(said(open.filter((t) => t.ends !== "landed")), []);
    });
    test(`${name}: after a jump of ${high} m he stands on a floor and can walk on`, () => {
      assert.ok(all.some((t) => t.from - t.to > 2));
      assert.deepEqual(said(all.filter((t) => t.end.lift || t.end.hop || !t.free)), []);
    });
  }

const plate = (x0: number, x1: number): Story["plates"][number] => ({
    outer: [
      [x0, -10],
      [x1, -10],
      [x1, 10],
      [x0, 10],
    ],
    holes: [],
  }),
  story = (level: number, floor: number, more: Partial<Story>): Story => ({
    level,
    floor,
    ceiling: floor + 3.5,
    plates: [],
    over: [],
    holes: [],
    walls: [],
    rails: [],
    rooms: [],
    ways: [],
    ...more,
  }),
  small: Plan = {
    name: "Mall",
    half: 1.1,
    outline: [],
    look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
    doors: [],
    ramps: [{ levels: [0, 1], low: [15, 0], high: [23, 0] }],
    stories: [
      story(0, 10, { plates: [plate(0, 30)] }),
      story(1, 14.6, { plates: [plate(23, 40)], rails: [[23, 1.2, 23, 10]] }),
    ],
  },
  walk = walkOf(small),
  STEPS = 360;
const goes = (him: Him, way: Point, steps = STEPS): Him[] => {
  const all = [him];
  for (let k = 0; k < steps; k += 1) all.push(moved(walk, all[all.length - 1], way));
  return all;
};
test("the middle rail of an escalator stops a walk and lets a jump over to the other lane", () => {
  const start = stood(19, -0.55, 12.3),
    walks = goes(start, [0, 3.2]).at(-1) as Him,
    jumps = goes(jumped(start, TRAINED), [0, 3.2], 60).at(-1) as Him;
  assert.ok(walks.y < 0, `${walks.y}`);
  assert.ok(jumps.y > 0, `${jumps.y}`);
});
test("over the side of an escalator he falls to the floor below, without a jerk on the way", () => {
  const all = goes(jumped(stood(20, -0.6, 12.875), JUMP), [0, -3.2]),
    end = all.at(-1) as Him,
    feet = all.map((h) => h.eye + h.lift + h.hop);
  assert.deepEqual([end.eye, end.lift, end.hop], [10, 0, 0]);
  assert.ok(end.y < -1.1);
  for (const [k, z] of feet.entries()) assert.ok(!k || Math.abs(z - feet[k - 1]) < 0.15, `${feet[k - 1]} to ${z}`);
});
test("where a jump from above meets the escalator he stands on it", () => {
  const all = goes({ ...stood(21, 0.6, 10), lift: 5, fall: -0.1 }, [0, 0]),
    end = all.at(-1) as Him;
  assert.equal(end.lift, 0);
  assert.ok(Math.abs(end.eye - 13.45) < 0.05, `${end.eye}`);
});
test("where nothing of the hall lies below he is held at the edge, in the air as on his feet", () => {
  for (const him of [stood(38, 0, 14.6), jumped(stood(38, 0, 14.6), TRAINED)])
    for (const at of goes(him, [3.2, 0])) assert.ok(at.x <= 40 && at.eye === 14.6, `${at.x}, ${at.eye}`);
});
test("a floor above is an edge for his head until he is under it", () => {
  const his = { eye: 10, lift: 3.6, hop: 0, high: 1.7 };
  assert.equal(walk.may([22.9, -5], [23.1, -5], his), false);
  assert.equal(walk.may([22.9, -5], [23.1, -5], { ...his, lift: 2.5 }), true);
  assert.equal(walk.may([23.1, -5], [23.2, -5], his), true);
});
test("whoever only walks is never in the air", () => {
  for (const way of [
    [3, 1],
    [-3, 1],
    [1, 3],
    [1, -3],
  ] as Point[])
    for (const at of goes(stood(26, 4, 14.6), way, 900)) assert.equal(at.lift, 0);
});
test("a ride keeps its wheels on the floor, so no hop takes it over a railing inside", () => {
  for (const hop of [0, 0.35, 1.2]) {
    let x = 26;
    for (let k = 0; k < 120; k += 1) [x] = clearOf([walk], x - 0.1, 5, rideAt(14.6, hop, 1.7), 0.42);
    assert.ok(x > 23.4, `${hop} m up he came to ${x}`);
  }
});
