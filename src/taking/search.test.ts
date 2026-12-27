import assert from "node:assert/strict";
import { test } from "node:test";
import { tooMuch } from "./charges.ts";
import { flees, town } from "./chased.ts";
import { did, CLEAN, pass, waits } from "./leaves.ts";
import { byLane } from "./lanes.ts";
import { gives, rules as law } from "./law.ts";
import { begun, type City, type Him, pursued, rules, wide } from "./pursuit.ts";
import { changed, follows, inside, NONE, notices, pace } from "./search.ts";

const seeded = (n: number): (() => number) => {
  let a = n * 7919 + 13;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
};
const AWAY = { ...rules, near: { ...rules.near, places: [] } },
  red = { ride: "sedan red", suit: null },
  grey = { ride: "sedan grey", suit: null };
const seen = follows(NONE, { x: 0, y: 0, looks: { ride: "", suit: "own" } }, { seen: true, knows: true, t: 0 });

test("they look round the place where they last saw him, in a circle that grows up to a point", () => {
  const later = follows(seen, { x: 80, y: 0, looks: red }, { seen: false, knows: false, t: 5 });
  assert.equal(later, seen);
  assert.ok(wide(0, 3, 0) < wide(0, 3, 5) && wide(0, 3, 999) === rules.search.most[2]);
  assert.ok(inside(seen, { x: 50, y: 0 }, 2, 1) && !inside(seen, { x: 200, y: 0 }, 2, 1));
  assert.equal(
    follows(seen, { x: 80, y: 0, looks: red }, { seen: false, knows: true, t: 5 }).looks,
    seen.looks,
    "which way he turned tells nobody that he changed",
  );
});
test("another car or other clothes help only when nobody saw him change", () => {
  assert.deepEqual(
    [changed(seen, { ride: "", suit: "own" }), changed(seen, red), changed(seen, { ride: "bike", suit: "coat" })],
    [0, 1, 2],
  );
  assert.ok(notices(seen, red) < 1 && notices(seen, { ride: "bike", suit: "coat" }) < notices(seen, red));
  assert.equal(changed(follows(seen, { x: 0, y: 0, looks: red }, { seen: true, knows: true, t: 3 }), red), 0);
  assert.equal(
    changed(follows(seen, { x: 0, y: 0, looks: red }, { seen: true, knows: true, t: 3 }), { ride: "", suit: "coat" }),
    2,
    "they remember the clothes he had on before he got in",
  );
});
test("in the circle the leaves fall more slowly, outside faster, and faster still for somebody they do not know", () => {
  const falls = (x: number, looks: typeof red): number => {
    let now = did(CLEAN, { ...gives.ride, leaves: 2 }, true, 0, law);
    const s = follows(NONE, { x: 0, y: 0, looks: red }, { seen: true, knows: true, t: 0 });
    for (let t = 0; t < 400; t += 0.1) {
      now = pass(waits(now, 0.1, pace(s, { x, y: 0, looks }, now.leaves, t)), false, t, law);
      if (!now.leaves) return t;
    }
    return Infinity;
  };
  assert.ok(Math.abs(falls(500, red) - law.falls * 2) < 0.3);
  assert.ok(falls(10, red) > falls(500, red) * 1.8);
  assert.ok(falls(500, grey) < falls(500, red) * 0.6);
});
/** The rule was written into `balance` before anything was measured: the middle one of these drivers. */
test("a driver who takes every second corner at speed loses them in the time that `balance` gives", () => {
  const runs = (leaves: number, many: number, hides?: number) =>
    Array.from({ length: many }, (_, n) =>
      flees(leaves, { turns: 2, care: 0.9, top: 26, hides }, 300, seeded(n + 301)),
    );
  for (const leaves of [2, 3]) {
    const goal = rules.balance[leaves],
      all = runs(leaves, 61)
        .map((a) => a.lost ?? Infinity)
        .sort((a, b) => a - b),
      middle = all[30];
    assert.ok(goal && middle >= goal[0] && middle <= goal[1], `${leaves} leaves: ${middle.toFixed(0)} s`);
  }
  assert.equal(rules.balance[5], null);
  assert.ok(runs(5, 10).filter((a) => a.lost !== null).length <= 1, "nobody drives away from five");
  assert.ok(
    runs(5, 10, 1).filter((a) => a.lost !== null).length >= 8,
    "whoever leaves the car and hides gets away from five",
  );
});
test("police cars stay on the street: not over grass, down a path or onto the ice after him", () => {
  const { lanes } = town(),
    street = (p: { x: number; y: number }): boolean => byLane(lanes, p, 8);
  assert.ok(street({ x: 470, y: 718 }) && !street({ x: 495, y: 780 }));
  const him: Him = {
      x: 495,
      y: 750,
      z: 0,
      face: 0,
      dx: 1,
      dy: 0,
      vx: 0,
      vy: 0,
      v: 0,
      speed: 0,
      front: 2.4,
      rear: -2.3,
      wide: 1.9,
      sits: "car",
      heavy: 1600,
      gone: false,
      calm: false,
      seen: 1,
    },
    chase = begun(),
    toss = seeded(4);
  const city: City = {
    lanes,
    street,
    solid: () => false,
    things: () => [],
    people: () => [],
    sees: () => true,
    inView: () => false,
    enters: () => true,
    leaves: () => {},
  };
  let far = 0,
    out = 0,
    near = Infinity;
  for (let t = 0; t < 60; t += 1 / 60) {
    const now = pursued(chase, him, city, { leaves: 4, also: false, t, dt: 1 / 60, toss }, AWAY);
    out += now.gets.length;
    for (const c of chase.cars) {
      if (!byLane(lanes, c, 12)) far += 1;
      near = Math.min(near, Math.hypot(c.x - him.x, c.y - him.y));
    }
  }
  assert.equal(far, 0);
  assert.ok(out > 0, "they go after him on foot");
  assert.ok(near < 45, `${near.toFixed(0)} m`);
});
test("nobody is praised for getting away after much harm", () => {
  assert.equal(tooMuch(new Map([["killed", 1]])), true);
  assert.equal(
    tooMuch(
      new Map([
        ["ran", 2],
        ["mountie", 1],
      ]),
    ),
    true,
  );
  assert.equal(
    tooMuch(
      new Map([
        ["ran", 1],
        ["speed", 4],
        ["fled", 1],
      ]),
    ),
    false,
  );
});
