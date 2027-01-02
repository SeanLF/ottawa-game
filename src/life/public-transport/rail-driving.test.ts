import assert from "node:assert/strict";
import { test } from "node:test";
import { railRoom, railSpeed, rule } from "./rail-driving.ts";
import type { Path } from "./timetable.ts";

const track: Path = {
  at: new Float64Array([0, 0, 200, 0]),
  far: new Float64Array([0, 200]),
  ease: new Float64Array([0, 200]),
  kind: new Uint8Array(2),
  long: 200,
  z: null,
  low: null,
};

test("a rail driver can accelerate and brake but cannot drive past the stop point", () => {
  assert.ok(railSpeed(track, 0, 0, 1, Infinity, 1) > 0);
  assert.ok(railSpeed(track, 0, 12, -1, Infinity, 1) < 12);
  assert.equal(railSpeed(track, 0, 12, 1, 0, 1), 0);
  assert.ok(railSpeed(track, 0, 12, 1, 1, 1) <= 1);
});

test("a person or train on the same track reduces the available rail, with a margin", () => {
  const p = { x: 50, y: 0, z: 0 };
  assert.deepEqual(railRoom(track, 0, [], [{ ...p, z: 9 }]), { room: Infinity, person: false });
  const person = railRoom(track, 0, [], [p]);
  assert.ok(person.person && person.room < p.x - rule.clearance);
  const train = railRoom(track, 0, [{ ...p, front: 3, rear: -10, wide: 2.6, dx: 1, dy: 0, v: 0 }], []);
  assert.ok(!train.person && train.room < p.x - 10 - rule.clearance);
});
