import assert from "node:assert/strict";
import { test } from "node:test";
import { apart, heightOf, placed, planOf } from "./blueprint.ts";
import { type Kit, laidOf, roundsOf, seatsIn, type Stuff, wallsOf } from "./fittings.ts";
import { HALLS } from "./halls.ts";
import { lanes } from "./lanes.ts";
import { Mason } from "./mason.ts";
import { type Plan, type Point, rules, type Segment } from "./plan.ts";
import { raise } from "./raise.ts";
import { risesTo } from "./vault.ts";

const STEP = 0.4, BODY = 0.3, MOST = 150_000, STUFFS: Stuff[] = ["stone", "vault", "trim", "marble", "carpet", "wood", "metal", "cloth", "paint", "glow", "glass"];
const off = ([ax, ay, bx, by]: Segment, x: number, y: number): number => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * u - x, ay + dy * u - y); };

for (const h of HALLS) {
  const things = laidOf(h), bare = planOf(h), { page } = placed(h), plan: Plan = { ...bare, stories: bare.stories.map((s) => ({ ...s, walls: [...s.walls, ...wallsOf(things, s.level).map(([a, b, c, d]): Segment => [...page([a, b]), ...page([c, d])])] })) };
  const walk = rules(plan), door = lanes(plan), rounds = [...roundsOf(things), ...h.columns.flatMap((c) => c.at.map((at) => ({ level: c.level, at: at as Point, r: c.thick * 0.68 })))];
  /** Everywhere he can get to from just inside the front door, by small steps. */
  const reached = (() => {
    const first: [number, number, number] = [0, h.door.thick + 1, h.street + heightOf(h, h.door.level)], seen = new Map<string, [number, number, number]>(), open = [first], key = (x: number, y: number, z: number) => `${Math.round(x / STEP)},${Math.round(y / STEP)},${walk.near(z).level}`;
    while (open.length) {
      const [x, y, z] = open.pop() as [number, number, number];
      for (const [dx, dy] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
        const a = x + dx, b = y + dy, [px, py] = page([a, b]), floor = walk.ground(px, py, z);
        if (floor === null || Math.abs(floor - z) > 0.4) continue;
        if (seen.has(key(a, b, floor)) || rounds.some((r) => Math.abs(h.street + heightOf(h, r.level) - floor) < 1 && Math.hypot(r.at[0] - a, r.at[1] - b) < r.r + 0.2)) continue;
        const { edges } = walk;
        let held = false;
        for (let k = 0; k < edges.length && !held; k += 8) held = floor + 1 > edges[k + 6] && floor + 0.5 < edges[k + 6] + edges[k + 5] && off([edges[k], edges[k + 1], edges[k + 2], edges[k + 3]], px, py) < BODY;
        if (held) continue;
        seen.set(key(a, b, floor), [a, b, floor]);
        open.push([a, b, floor]);
      }
    }
    return [...seen.values()];
  })();

  test(`${h.name}: he comes from the front door into every room`, () => {
    for (const r of h.rooms) { const [x0, y0, x1, y1] = r.box, z = h.street + heightOf(h, r.level); assert.ok(reached.filter(([x, y, f]) => x > x0 && x < x1 && y > y0 && y < y1 && Math.abs(f - z) < 0.1).length > 20, `no way into ${r.name}`); }
  });
  test(`${h.name}: the walls hold him, there is no way out beside the door`, () => {
    for (const [x, y] of reached) assert.ok(apart(plan.outline, ...page([x, y])) === 0, `he stands outside at ${x.toFixed(1)}, ${y.toFixed(1)}`);
  });
  test(`${h.name}: the street door leads in and out, over the ground before it`, () => {
    const d = plan.doors[0], [x, y] = page([0, -(d.porch?.deep ?? 0) + 0.2]), lane = door.lane(x, y, d.porch?.foot ?? d.street);
    assert.ok(lane, "no way under the porch");
    assert.ok(Math.abs(lane.floor(x, y) - (d.porch?.foot ?? d.street)) < 0.1);
    assert.equal(door.within(x, y, d.street), null);
    assert.equal(door.within(...page([0, 0.4]), d.street), d.level);
    assert.equal(walk.ground(...page([0, h.door.thick + 0.5]), d.street), d.street + heightOf(h, d.level));
  });
  test(`${h.name}: everybody and every seat is on a floor and in no wall`, () => {
    const spots = [...seatsIn(things), ...h.people, ...h.plants].map((p) => ({ level: p.level, at: p.at as Point }));
    for (const { level, at } of spots) { const [x, y] = page(at), z = h.street + heightOf(h, level); assert.equal(walk.ground(x, y, z), z, `nothing under ${at}`); assert.ok(plan.stories.find((s) => s.level === level)?.walls.every((w) => off(w, x, y) > 0.2), `${at} is in a wall`); }
    for (const p of h.people) assert.ok(rounds.every((r) => r.level !== p.level || Math.hypot(r.at[0] - p.at[0], r.at[1] - p.at[1]) > r.r + 0.1), `${p.at} stands in something`);
  });
  test(`${h.name}: it is light enough to draw`, () => {
    const kit = Object.fromEntries(STUFFS.map((k) => [k, new Mason()])) as Kit;
    for (const _ of raise(kit, h, things)) void _;
    const all = Object.values(kit).reduce((n, m) => n + m.index.length / 3, 0);
    assert.ok(all < MOST, `${all} triangles`);
    for (const [k, m] of Object.entries(kit)) assert.ok(m.at.every(Number.isFinite), `${k} has a broken corner`);
  });
  test(`${h.name}: it says where its facts are from, and what is a guess`, () => {
    assert.ok(h.facts.length > 0);
    for (const g of h.guesses) assert.match(g, /^guess: /);
  });
}
test("a vault over a window grows out of the wall and meets the great one without a step", () => {
  const v = { radius: 6.7, spring: 14.5, bays: [{ at: 0, radius: 5.4 }] };
  assert.equal(risesTo(v, 5.4, 6.7), 14.5);
  assert.ok(Math.abs(risesTo(v, 0, 8) - 19.9) < 1e-9);
  assert.ok(Math.abs(risesTo(v, 0, 0) - 21.2) < 1e-9);
  for (let out = 0; out < 6.6; out += 0.01) assert.ok(Math.abs(risesTo(v, 1, out) - risesTo(v, 1, out + 0.01)) < 0.09);
});
test("a place in the house is the same place in the city and back", () => {
  const { page, own } = placed({ at: [206, 454], facing: -25.5 }), [x, y] = own(...page([3, 40]));
  assert.ok(Math.hypot(x - 3, y - 40) < 1e-9);
  const [a, b] = page([0, 10]);
  assert.ok(a > 206 && b < 454, "into the house is east and a little south");
});
test("far from a house is far, inside it is nothing", () => {
  const ring: Point[][] = [[[0, 0], [10, 0], [10, 10], [0, 10]]];
  assert.equal(apart(ring, 5, 5), 0);
  assert.equal(apart(ring, 13, 14), 5);
});
