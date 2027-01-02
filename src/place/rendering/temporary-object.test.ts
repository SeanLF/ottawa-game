import assert from "node:assert/strict";
import { test } from "node:test";
import { Camera, Group, Mesh, Scene } from "three";
import { guest } from "./temporary-object.ts";

test("a room behind an open door is seen, though the scene hides whatever comes in until it is warm", () => {
  const scene = new Scene(),
    group = new Group(),
    door = new Mesh(),
    eye = new Camera();
  scene.addEventListener("childadded", ({ child }) => child.traverse((o) => o.layers.set(30)));
  group.add(door);
  let seen = false;
  guest(scene, group, () => {
    seen = door.layers.test(eye.layers) && door.parent === group && group.parent === scene;
  });
  assert.deepEqual([seen, scene.children.length, group.children.length], [true, 0, 0]);
});
test("the group leaves the scene when the picture fails", () => {
  const scene = new Scene(),
    group = new Group();
  assert.throws(() =>
    guest(scene, group, () => {
      throw new Error("no picture");
    }),
  );
  assert.equal(scene.children.length, 0);
});
