import assert from "node:assert/strict";
import { test } from "node:test";
import {
  against,
  holding,
  type On,
  type Offence,
  offences,
  pulled,
  rolled,
  type Stop,
  stopping,
  wrong,
} from "./tickets.ts";

const two = { lanes: [1, 1] as const, wide: 3.5, rank: 2, bike: 0 },
  one = { lanes: [2, 0] as const, wide: 3.5, rank: 2, bike: 0 },
  track = { lanes: [1, 0] as const, wide: 2, rank: -1, bike: 2 };
const on = (street: On["street"], right: number, goes: On["goes"]): On => ({ street, right, goes, sign: null }),
  sight = { on: on(two, 1.7, 1), crossing: false, slab: false, speed: 9, speeds: false };
test("who keeps right is let be, whichever way he goes", () => {
  assert.equal(against(on(two, 1.7, 1)), false);
  assert.equal(against(on(two, -1.7, -1)), false);
  assert.equal(against(on(two, -0.4, 1)), false, "a wheel over the line round a parked car");
});
test("the other side of the line and a one-way street from its end are the wrong way", () => {
  assert.equal(against(on(two, -1.7, 1)), true);
  assert.equal(against(on(two, 1.7, -1)), true);
  for (const right of [-3, 0, 3]) {
    assert.equal(against(on(one, right, -1)), true);
    assert.equal(against(on(one, right, 1)), false);
  }
  assert.equal(against(on(two, -1.7, 0)), false, "he only crosses it");
});
test("a cycle track counts only where no lane for cars is under him", () => {
  assert.equal(wrong({ ...sight, on: holding([on(track, 0.2, 1)]) }), "track");
  assert.equal(wrong({ ...sight, on: holding([on(track, 0.2, 1), on(two, 1.7, 1)]) }), null);
});
test("the sidewalk is for feet, and a junction is nobody's wrong side", () => {
  assert.equal(wrong({ ...sight, on: null, slab: true }), "walk");
  assert.equal(wrong({ ...sight, on: null, slab: true, speed: 1 }), null, "he parks there");
  assert.equal(wrong({ ...sight, on: on(two, -1.7, 1), crossing: true }), null);
});
const drives = (speeds: number[]): boolean => {
  let was = { near: false, slowest: Infinity },
    ran = false;
  speeds.forEach((v, k) => {
    const [next, now] = rolled(was, k < speeds.length - 1 ? 5 - k : null, v);
    was = next;
    ran ||= now;
  });
  return ran;
};
test("a stop sign wants him nearly still, once", () => {
  assert.equal(drives([8, 7, 6, 7]), true);
  assert.equal(drives([8, 3, 0.4, 4]), false);
});
test("he stops and gets a ticket, or drives on and it gets worse", () => {
  const goes = (speed: (t: number) => number) => {
    let stop: Stop | null = null;
    const all: string[] = [];
    for (let t = 0; t < 20; t += 0.25) {
      const [next, turn] = pulled(stop, { t, seen: t === 0 ? "wrong" : null, speed: speed(t) });
      stop = next;
      if (turn) all.push(turn);
    }
    return all;
  };
  assert.deepEqual(
    goes((t) => (t < 4 ? 8 : 0)),
    ["asked", "ticket"],
  );
  assert.deepEqual(
    goes(() => 12),
    ["asked", "fled"],
  );
  assert.deepEqual(
    goes((t) => (t > stopping.waits - 0.6 ? 0 : 9)),
    ["asked", "ticket"],
    "at the last moment is still in time",
  );
});
test("every offence has a price and words that fit", () => {
  for (const [what, { says, fine }] of Object.entries(offences) as [Offence, { says: string; fine: number }][])
    assert.ok(fine > 0 && says.length < 40, what);
});
