import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { flanks } from "./camera-collision.ts";
import { rig, type Shot } from "./camera-rig.ts";
import rides from "./rides.json" with { type: "json" };

const DT = 1 / 60,
  EYES = 1.68,
  LAID = 0.58,
  held = (far: number, seconds: number) => {
    const camera = new THREE.PerspectiveCamera(),
      view = rig(camera),
      walls = [-far, -30, -far, 30],
      step = (shot: Shot, z: number) =>
        view.step(
          DT,
          {
            x: 0,
            y: 0,
            z,
            look: 0,
            tilt: shot === "down" ? -0.95 : 0,
            lean: 0,
            speed: 0,
            shot,
            zoom: null,
            wide: 0,
            sits: shot === "down",
          },
          { walls, ground: () => 0, posts: [], lid: () => null },
        );
    for (let k = 0; k < 30; k += 1) step("eyes", EYES);
    for (let t = 0; t < seconds; t += DT) step("down", LAID);
    const { x, y, z } = camera.position;
    return { far: Math.hypot(x, y - LAID, z), beyond: x < -far };
  };
test("whoever is held down is seen from outside at once and stays so, also with a wall right behind him, because the officer's head is where his eyes were", () => {
  for (const wall of [0.4, 0.8, 1.5, 20])
    for (const seconds of [DT / 2, 0.2, 0.6, 3]) {
      const { far, beyond } = held(wall, seconds);
      assert.ok(
        far > 1.5 && !beyond,
        `wall ${wall} m behind, after ${seconds.toFixed(2)} s: ${far.toFixed(2)} m off${beyond ? ", behind the wall" : ""}`,
      );
    }
});

test("behind a timber truck the camera never sits in the logs, even with a tram right behind it", () => {
  const camera = new THREE.PerspectiveCamera(),
    view = rig(camera),
    truck = rides["timber-truck"],
    shot = truck.shot as Shot;
  const tram = { x: -8.6, y: 0, dx: 1, dy: 0, front: 3, rear: -3, wide: 2.6 };
  for (let k = 0; k < 200; k += 1)
    view.step(
      1 / 60,
      { x: 0, y: 0, z: 1.6, look: 0, tilt: 0, lean: 0, speed: 0, shot, zoom: null, wide: 0 },
      { walls: [], sides: flanks([tram], 0, 0, 0), ground: () => 0, posts: [], lid: () => null },
    );
  assert.ok(camera.position.x < -truck.long, `${camera.position.x} is in the load of ${truck.long}`);
});

const thrown = (sides: number[]): number => {
  const camera = new THREE.PerspectiveCamera(),
    view = rig(camera),
    step = (shot: Shot, near: number[]): void =>
      view.step(
        DT,
        { x: 0, y: 0, z: 1.2, look: 0, tilt: 0, lean: 0, speed: 0, shot, zoom: null, wide: 0, sits: shot === "thrown" },
        { walls: [], sides: near, ground: () => 0, posts: [], lid: () => null },
      );
  let least = Infinity;
  for (let k = 0; k < 60; k += 1) step("walk", []);
  for (let k = 0; k < 120; k += 1) {
    step("thrown", sides);
    if (k > 6) least = Math.min(least, Math.hypot(camera.position.x, camera.position.z));
  }
  return least;
};
test("whoever a car has thrown stays in the picture with that car right behind him", () => {
  const car = { x: -2.6, y: 0, dx: 1, dy: 0, front: 2.2, rear: -2.2, wide: 1.9 };
  assert.ok(thrown(flanks([car], 0, 0, 0)) > 1.5);
});
test("and against a wall the view goes round him and never through it", () => {
  const camera = new THREE.PerspectiveCamera(),
    view = rig(camera);
  for (let k = 0; k < 200; k += 1) {
    view.step(
      DT,
      { x: 0, y: 0, z: 1.2, look: 0, tilt: 0, lean: 0, speed: 0, shot: "thrown", zoom: null, wide: 0, sits: true },
      { walls: [-0.8, -30, -0.8, 30], ground: () => 0, posts: [], lid: () => null },
    );
    assert.ok(camera.position.x > -0.8, `${k}: ${camera.position.x}`);
  }
  assert.ok(Math.hypot(camera.position.x, camera.position.z) > 2);
});

test("he stands in the middle with empty hands, and with something to aim to the left but never near the edge, also on an upright phone", () => {
  const at = (aims: boolean, aspect: number): number => {
    const camera = new THREE.PerspectiveCamera(60, aspect),
      view = rig(camera);
    for (let k = 0; k < 120; k += 1)
      view.step(
        DT,
        { x: 0, y: 0, z: EYES, look: 0, tilt: 0, lean: 0, speed: 0, shot: "walk", zoom: null, wide: 0, aims },
        { walls: [], ground: () => 0, posts: [], lid: () => null },
      );
    camera.updateMatrixWorld();
    return new THREE.Vector3(0, EYES, 0).project(camera).x;
  };
  for (const aspect of [0.46, 2.17]) {
    assert.ok(Math.abs(at(false, aspect)) < 0.01, `empty hands, ${aspect}: ${at(false, aspect)}`);
    assert.ok(at(true, aspect) < -0.08 && at(true, aspect) > -0.35, `armed, ${aspect}: ${at(true, aspect)}`);
  }
});
