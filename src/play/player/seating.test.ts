import assert from "node:assert/strict";
import { test } from "node:test";
import type { Aboard, Seat } from "../../place/street/sitting/seat-registry.ts";
import { WALKS } from "../../place/street/sitting/sit-poses.ts";
import { parked } from "./move.ts";
import { seating, sunk } from "./seating.ts";

const bench: Seat = { x: 0, y: 0, z: 0.5, face: 0 };

test("sitting on a bench takes three quarters of a second and rising steps in front", () => {
  const me = { x: 0, y: 0, look: 0 },
    motion = parked(),
    ground = { eye: 0, indoors: () => false, standable: () => true, surface: () => 0 },
    sit = seating(me, motion, ground, () => false);
  motion.vx = 3;
  assert.equal(sit.sit(bench), true);
  assert.equal(motion.vx, 0);
  sit.step(0.375, false, () => {});
  assert.equal(sunk(sit.now!), 0.5);
  sit.step(0.375, false, () => {});
  assert.equal(sunk(sit.now!), 1);
  assert.equal(sit.sit(null), true);
  sit.step(0.75, false, () => {});
  assert.equal(sit.now, null);
  assert.deepEqual(me, { x: 0.62, y: 0, look: 0 });
});

test("boarding waits at a shut door. Standing aboard keeps the seat animation at zero", () => {
  const me = { x: 0, y: 0, look: 0 },
    ground = { eye: 0, indoors: () => false, standable: () => true, surface: () => 0 },
    sit = seating(me, parked(), ground, () => false);
  const on: Aboard = {
    goes: () => {},
    gone: false,
    says: "",
    stands: true,
    step: { x: 1, y: 0 },
    mid: { x: 1, y: 0 },
    side: 1,
    floor: 0.3,
    road: 0,
    dx: 1,
    dy: 0,
    v: 0,
    open: false,
  };
  assert.equal(sit.sit({ ...bench, on }), true);
  for (let k = 0; k < 6; k += 1) sit.step(0.15, false, () => {});
  assert.equal(sit.now?.t, WALKS * 0.66);
  assert.ok(me.x < on.step.x);
  on.open = true;
  for (let k = 0; k < 16; k += 1) sit.step(0.15, false, () => {});
  assert.equal(sit.now?.t, 1);
  assert.equal(sit.now?.way.foot, 1);
  assert.equal(sunk(sit.now!), 0);
  assert.equal(ground.eye, 0.3);
});

test("a closed vehicle door checks the landing at road height and restores the current eye height", () => {
  const ground = {
      eye: 3,
      indoors: () => false,
      standable: () => {
        assert.equal(ground.eye, 1);
        return false;
      },
      surface: () => 0,
    },
    sit = seating({ x: 0, y: 0, look: 0 }, parked(), ground, () => false);
  const on: Aboard = {
    goes: () => {},
    gone: false,
    says: "",
    stands: false,
    step: { x: 1, y: 0 },
    mid: { x: 1, y: 0 },
    side: 1,
    floor: 3,
    road: 1,
    dx: 1,
    dy: 0,
    v: 0,
    open: false,
  };
  assert.equal(sit.sit({ ...bench, on }), true);
  assert.equal(sit.getsOff(), false);
  assert.equal(ground.eye, 3);
});
