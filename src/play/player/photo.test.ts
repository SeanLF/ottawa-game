import assert from "node:assert/strict";
import { test } from "node:test";
import { photography } from "./photo.ts";

test("photo mode takes the camera position and restores the player and their remaining hop", () => {
  const me = { x: 12, y: 10, lift: 2, look: -0.5, tilt: 0.2 },
    motion = { face: 1 },
    ground = {
      eye: 8,
      surface: (x: number, y: number, z: number) => {
        assert.deepEqual([x, y, z, me.x, me.y], [3, -4, 10, 3, -4]);
        return 9;
      },
    },
    view = photography(me, motion, ground, () => 1.7);
  view.begin({ x: 3, y: 10, z: 4 }, ground.eye, 0.4, () => {
    assert.deepEqual([me.x, me.y, ground.eye], [12, 10, 8]);
    assert.equal(view.left?.lift, 2.4);
  });
  assert.deepEqual([me.x, me.y, me.lift, ground.eye], [3, -4, 0, 9]);
  assert.ok(Math.abs(view.low - 0.7) < 1e-12);

  me.look = 0;
  me.tilt = 0;
  motion.face = 0;
  view.end();
  assert.deepEqual(me, { x: 12, y: 10, lift: 2.4, look: -0.5, tilt: 0.2 });
  assert.equal(ground.eye, 8);
  assert.equal(motion.face, 1);
  assert.equal(view.left, null);
  assert.equal(view.low, 0);
});

test("photo movement comes up from below the floor before climbing and stays near the player", () => {
  const me = { x: 0, y: 0, lift: 0, look: 0, tilt: 0 },
    ground = { eye: 0, surface: () => 0 },
    view = photography(me, { face: 0 }, ground, () => 1.7);
  view.begin({ x: 0, y: 1.2, z: 0 }, ground.eye, 0, () => {});
  view.rise(1, 1, 260);
  assert.equal(me.lift, 0);
  assert.equal(view.low, 0);
  view.rise(1, 1, 260);
  assert.equal(me.lift, 2.2);
  view.rise(2, -1, 260);
  assert.equal(me.lift, 0);
  assert.equal(view.low, 1.35);

  me.x = 180;
  me.y = 240;
  view.limit();
  assert.deepEqual([me.x, me.y], [90, 120]);
});

test("photo zoom clamps the target and eases to it without changing the starting field of view", () => {
  const me = { x: 0, y: 0, lift: 0, look: 0, tilt: 0 },
    view = photography(me, { face: 0 }, { eye: 0, surface: () => 0 }, () => 1.7);
  view.adjust(10);
  assert.equal(view.zoom, 50);
  view.step(Math.log(2) / 3.5);
  assert.equal(view.zoom, 62);
  view.adjust(0.001);
  view.step(Math.log(2) / 3.5);
  assert.equal(view.zoom, 38);
  assert.equal(view.pace(false), 2.8499999999999996);
});
