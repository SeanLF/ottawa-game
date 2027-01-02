import assert from "node:assert/strict";
import { test } from "node:test";
import { type Flight, felt, flown, grenades, hidden, thrown } from "./grenades.ts";

const flat = () => 0,
  open = () => false;
const flies = (wall: (x: number, y: number) => boolean, dt = 1 / 60): Flight => {
  let f = thrown(0, 0, 1.6, [1, 0, 0]);
  while (f.age < grenades.fuse - 1e-6) f = flown(f, dt, flat, wall);
  return f;
};
test("thrown level it lies on the ground when it goes off, well outside of what hurts him", () => {
  const end = flies(open);
  assert.ok(end.z < 0.4 && end.x > grenades.reaches && end.x < 25, JSON.stringify(end));
  assert.ok(Math.abs(flies(open, 1 / 12).x - end.x) < 1);
});
test("it comes back from a wall and never gets through one, even in a slow picture", () => {
  for (const dt of [1 / 60, 0.2]) assert.ok(flies((x) => x > 5 && x < 5.5, dt).x <= 5);
});
test("near it everybody goes down, at the edge nobody feels it, and in between it only wounds", () => {
  assert.equal(felt(0), grenades.blow);
  assert.equal(felt(grenades.kills), grenades.blow);
  assert.equal(felt(grenades.reaches + 1), 0);
  const between = felt((grenades.kills + grenades.reaches) / 2);
  assert.ok(between > 0 && between < grenades.blow);
});
test("a wall covers whoever stands behind it", () => {
  const wall = (x: number) => x > 2 && x < 2.6;
  assert.deepEqual(
    [hidden({ x: 0, y: 0 }, { x: 5, y: 0 }, wall), hidden({ x: 0, y: 0 }, { x: 1.5, y: 0 }, wall)],
    [true, false],
  );
});
