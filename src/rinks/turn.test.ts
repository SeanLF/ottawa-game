import assert from "node:assert/strict";
import { test } from "node:test";
import { kickOff, play } from "./game.ts";
import places from "./places.json" with { type: "json" };
import rules from "./rinks.json" with { type: "json" };
import {
  circle,
  frameOf,
  gateOf,
  loopOf,
  outward,
  type Point,
  pointOn,
  spotOf,
  type Turner,
  widest,
  world,
} from "./turn.ts";

const inside = (ring: Point[], x: number, y: number) => {
  let on = false;
  ring.forEach(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  });
  return on;
};
const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const rinks = places.map((p) => ({ ...p, loop: loopOf(p.ring as Point[]) }));

test("the three rinks everybody knows are there", () => {
  for (const name of ["Marion Dewar Plaza", "Lansdowne Park", "Rideau Hall"])
    assert.equal(places.filter((p) => p.name === name && p.kind === "court").length, 1, name);
});
test("every rink has a kind with rules, and lies on nearly level ground", () => {
  for (const p of places) {
    assert.ok(p.kind in rules.kinds, p.kind);
    assert.ok(p.spread < 1.2, `${p.name} ${p.spread}`);
  }
});
test("who skates in circles stays on the ice of every rink, all the way round", () => {
  for (const { name, ring, loop } of rinks)
    for (const out of [rules.skate.inner, widest(loop)])
      for (let s = 0; s < loop.long; s += 1) {
        const { x, y } = spotOf(loop, { s, out, pace: 1 });
        assert.ok(inside(ring as Point[], x, y), `${name} at ${s}`);
      }
});
test("boards, seats and snow go on the outside", () => {
  for (const { name, ring, loop } of rinks)
    for (let s = 0; s < loop.long; s += 2) {
      const [ox, oy] = outward(loop, s),
        { x, y } = spotOf(loop, { s, out: 1, pace: 1 });
      assert.ok(!inside(ring as Point[], x + ox * 1.5, y + oy * 1.5), `${name} at ${s}`);
    }
});
test("a fast skater does not run through a slow one in front", () => {
  const loop = rinks[0].loop,
    slow: Turner = { s: 10, out: 0.7, pace: 0.6 },
    fast: Turner = { s: 4, out: 0.7, pace: 4 };
  for (let k = 0; k < 60 * 20; k += 1) {
    circle(loop, [slow, fast], 1 / 60);
    const a = spotOf(loop, slow),
      b = spotOf(loop, fast);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.6, `second ${k / 60}`);
  }
  assert.notEqual(slow.out, fast.out);
});
test("a full rink stays on the ice for ten minutes", () => {
  const { loop, ring } = rinks[places.findIndex((p) => p.name === "Marion Dewar Plaza")],
    chance = lots(9),
    all = Array.from(
      { length: 26 },
      (): Turner => ({
        s: chance() * loop.long,
        out: rules.skate.inner + chance() * (widest(loop) - rules.skate.inner),
        pace: 1.6 + chance() * 2.6,
      }),
    );
  for (let k = 0; k < 60 * 600; k += 1) circle(loop, all, 1 / 60);
  for (const one of all) {
    const { x, y } = spotOf(loop, one);
    assert.ok(inside(ring as Point[], x, y));
  }
});
test("in ten minutes of hockey nobody leaves the ice and the puck keeps moving", () => {
  const g = kickOff(40, 18, 8),
    chance = lots(5);
  let went = 0,
    still = 0;
  for (let k = 0; k < 60 * 600; k += 1) {
    const { u, v } = g.puck;
    play(g, 1 / 60, chance);
    const moved = Math.hypot(g.puck.u - u, g.puck.v - v);
    went += moved;
    still = moved < 0.002 ? still + 1 : 0;
    assert.ok(still < 60 * 6, `puck lies still at second ${k / 60}`);
    for (const p of g.players) assert.ok(Math.abs(p.u) <= 20 && Math.abs(p.v) <= 9 && Number.isFinite(p.u + p.v));
  }
  assert.ok(went > 600, String(went));
});
test("the long side of a rink is its long side", () => {
  for (const { loop } of rinks) {
    const f = frameOf(loop);
    assert.ok(f.long >= f.wide * 0.95);
    const [x, y] = world(f, 0, 0);
    assert.ok(Math.hypot(x - loop.mid[0], y - loop.mid[1]) < 1e-6);
  }
});
test("the gate before City Hall stays where the way from its door leads, whatever the ground says", () => {
  const { loop } = rinks[places.findIndex((p) => p.name === "Marion Dewar Plaza")],
    fixed = rules.gates["Marion Dewar Plaza"] as Point,
    frame = frameOf(loop);
  for (const height of [() => 70, (x: number) => 70 + x * 0.05, () => null]) {
    const [x, y] = pointOn(loop, gateOf(loop, frame, 70, height, fixed));
    assert.ok(Math.hypot(x - fixed[0], y - fixed[1]) < 0.3);
  }
});
test("another rink opens on a long side, away from a steep bank", () => {
  const loop = loopOf([
      [-20, -9],
      [20, -9],
      [20, 9],
      [-20, 9],
    ]),
    frame = frameOf(loop),
    bank = (_: number, y: number) => (y < -9 ? 5 : 0);
  const [x, y] = pointOn(loop, gateOf(loop, frame, 0, bank));
  assert.ok(y > 8 && Math.abs(x) < 20.1, `${x} ${y}`);
});
test("every gate named in the rules belongs to a rink that exists", () => {
  for (const name of Object.keys(rules.gates))
    assert.ok(
      places.some((p) => p.name === name),
      name,
    );
});
