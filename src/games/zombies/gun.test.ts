import assert from "node:assert/strict";
import { test } from "node:test";
import { fire, loaded, reload, settle, struck } from "./gun.ts";

const make = { rounds: 3, every: 0.2, reloads: 1.5 }, way = (x: number, y: number, z: number): [number, number, number] => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
test("a held trigger fires no faster than the gun can, and an empty gun loads itself", () => {
  let gun = loaded(make), bangs = 0;
  for (let t = 0; t < 0.59; t += 0.01) { const next = fire(gun, make, t); gun = next.gun; if (next.bang) bangs += 1; }
  assert.equal(bangs, 3);
  assert.equal(gun.rounds, 0);
  assert.equal(fire(gun, make, 1).bang, false);
  assert.equal(fire(gun, make, 2.2).bang, true);
});
test("loading a full gun does nothing, and loading twice does not start again", () => {
  assert.equal(reload(loaded(make), make, 0).filled, null);
  const once = reload(fire(loaded(make), make, 0).gun, make, 1);
  assert.equal(reload(once, make, 2).filled, once.filled);
  assert.equal(settle(once, make, 2.6).rounds, 3);
});
test("a shot meets the nearest body, tells head from trunk, and stops at a wall before it", () => {
  const near = { x: 10, y: 0, z: 0, face: Math.PI, size: 1 }, far = { ...near, x: 14 }, eye: [number, number, number] = [0, 0, 1.6];
  assert.equal(struck(eye, way(9.76, 0, -0.08), [far, near], 50)?.part, "head");
  assert.equal(struck(eye, way(10, 0, -0.6), [far, near], 50)?.body, near);
  assert.equal(struck(eye, way(10, 0, -0.6), [far, near], 50)?.part, "body");
  assert.equal(struck(eye, way(10, 0, -0.6), [near], 6), null);
  assert.equal(struck(eye, way(10, 2, 0), [near], 50), null);
  assert.equal(struck(eye, way(-1, 0, 0), [near], 50), null);
});
