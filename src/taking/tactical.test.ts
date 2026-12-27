import assert from "node:assert/strict";
import { test } from "node:test";
import type { Person } from "../people/folk";
import { CUTS } from "../people/clothes.ts";
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import { sees } from "./chase.ts";
import { town } from "./chased.ts";
import { table } from "./posts.ts";
import { begun, type City, type Him, pursued, rules } from "./pursuit.ts";
import { armoured, carries } from "./squad.ts";

/** Somebody drives straight on for some seconds and then stops: how often the van came, who got out of it and how far from him, and how fast he was then. */
const stops = (leaves: number, drives: number, also: Partial<Him> = {}, over: Partial<City> = {}) => {
  const { lanes, solid } = town(),
    him: Him = {
      x: 300,
      y: 718.3,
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
      ...also,
    },
    chase = begun(),
    out: { far: number; speed: number }[] = [],
    vans = new Set<number>();
  let n = 7,
    most = 0;
  const toss = (): number => {
      n = (n * 1664525 + 1013904223) % 4294967296;
      return n / 4294967296;
    },
    city: City = {
      lanes,
      solid,
      things: () => [],
      people: () => [],
      sees: (a, b, far) => sees(a, b, far, solid),
      inView: (p) => sees(him, p, 90, solid),
      enters: () => true,
      leaves: () => {},
      ...over,
    };
  for (let t = 0; t < 60; t += 1 / 60) {
    him.vx = him.v = him.speed = t < drives ? 11 : 0;
    him.x += him.vx / 60;
    for (const car of pursued(
      chase,
      him,
      city,
      { leaves, also: true, t, dt: 1 / 60, toss },
      { ...rules, near: { ...rules.near, places: [] } },
    ).gets)
      if (car.squad) out.push({ far: Math.hypot(car.x - him.x, car.y - him.y), speed: him.speed });
    for (const c of chase.cars) if (c.squad) vans.add(c.id);
    most = Math.max(most, chase.cars.filter((c) => c.squad && c.does === "rams").length);
  }
  return { out, vans: vans.size, rams: most };
};
test("with five leaves one dark van comes, and four get out at a distance once he is slow", () => {
  const { out, vans, rams } = stops(5, 32);
  assert.equal(vans, 1);
  assert.equal(rams, 0);
  assert.equal(out.length, rules.tactical.crew - 1);
  assert.ok(out.every((o) => o.far < rules.tactical.stops && o.speed < rules.tactical.slow));
});
test("nobody gets out while he drives on, and with four leaves there is no such van", () => {
  assert.equal(stops(5, 60).out.length, 0);
  assert.equal(stops(4, 32).vans, 0);
});
test("no tactical unit comes for a child or near the War Memorial, and no road is closed there", () => {
  assert.equal(stops(5, 32, { small: true }).vans, 0);
  assert.equal(stops(5, 32, { calm: true }).vans, 0);
  const { lanes, solid } = town(),
    him: Him = {
      x: 300,
      y: 718.3,
      z: 0,
      face: 0,
      dx: 1,
      dy: 0,
      vx: 11,
      vy: 0,
      v: 11,
      speed: 11,
      front: 2.4,
      rear: -2.3,
      wide: 1.9,
      sits: "car",
      heavy: 1600,
      gone: false,
      calm: false,
      seen: 1,
    },
    chase = begun();
  for (let t = 0; t < 40; t += 1 / 60) {
    him.x += 11 / 60;
    pursued(
      chase,
      him,
      {
        lanes,
        solid,
        things: () => [],
        people: () => [],
        sees: () => true,
        inView: () => false,
        solemn: () => true,
        enters: () => true,
        leaves: () => {},
      },
      { leaves: 5, also: true, t, dt: 1 / 60, toss: Math.random },
    );
    assert.equal(chase.bar, null);
  }
});
test("a shield stops what comes from the front but not at the legs, a vest takes a part, and another officer has neither", () => {
  const p = { x: 0, y: 0, face: 0 } as Person,
    name = `Male_Adult_05-${rules.tactical.dress.suit}`,
    front = { x: 10, y: 0 },
    back = { x: -10, y: 0 };
  assert.equal(armoured(p, name, "chest", front), rules.tactical.vest);
  carries(p, 0);
  assert.equal(armoured(p, name, "chest", front), 0);
  assert.equal(armoured(p, name, "leg", front), 1);
  assert.equal(armoured(p, name, "chest", back), rules.tactical.vest);
  assert.equal(armoured({ x: 0, y: 0, face: 0 } as Person, "Male_Adult_05-serge-3", "chest", front), 1);
});
test("their clothes exist for their bodies, and the van wears nobody's livery", () => {
  const { dress, paint } = rules.tactical,
    suits = wardrobe.suits as Record<string, { bodies: string[] } | undefined>;
  assert.ok(
    dress.bodies.every((b) => suits[dress.suit]?.bodies.includes(b)) && (CUTS as readonly string[]).includes(dress.cut),
  );
  assert.ok(Object.values(table.cars).every((c) => c.paint !== paint));
});
