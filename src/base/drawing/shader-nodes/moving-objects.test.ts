import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { MOVING, moves, movingBranches, shown, without } from "./moving-objects.ts";

test("a moving thing casts into its own map and is left out of the one for things that stand still", () => {
  const dog = moves(new THREE.Object3D()),
    own = new THREE.Layers();
  own.set(MOVING);
  assert.ok(dog.castShadow && dog.layers.test(own) && dog.layers.test(new THREE.Layers()));
  without(() => assert.equal(dog.castShadow, false));
  assert.equal(dog.castShadow, true);
  assert.throws(() =>
    without(() => {
      throw new Error("lost");
    }),
  );
  assert.equal(dog.castShadow, true);
});

test("a moving thing that is disposed is let go, so a hall left behind keeps nobody", () => {
  const scene = new THREE.Scene(),
    layers = new THREE.Layers(),
    folk = Array.from({ length: 3 }, () =>
      moves(new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 1)),
    );
  scene.add(...folk);
  assert.equal(movingBranches(scene, layers, 0)?.length, 3);
  for (const one of folk) one.dispose();
  assert.equal(movingBranches(scene, layers, 0)?.length, 0);
});

test("showing a streamed thing again keeps it in the map for moving things", () => {
  const own = new THREE.Layers(),
    car = moves(new THREE.Object3D()),
    house = new THREE.Object3D();
  own.set(MOVING);
  for (const o of [car, house]) {
    o.layers.set(30);
    shown(o);
  }
  assert.deepEqual([car.layers.test(own), house.layers.test(own)], [true, false]);
});

test("no ground shadow surface remains and every ride and flying thing casts a moving shadow", () => {
  const files = globSync("src/**/*.ts").filter((file) => !/\.(?:test|gpu)\.ts$/.test(file));
  for (const file of files) assert.ok(!readFileSync(file, "utf8").includes("ground shadow"), file);
  for (const file of [
    "src/play/rides/skateboard.ts",
    "src/play/rides/cart-ride.ts",
    "src/play/rides/dogs.ts",
    "src/play/rides/dogsled.ts",
    "src/play/rides/horse.ts",
    "src/play/rides/monowheel.ts",
    "src/play/rides/motorcycle.ts",
    "src/play/rides/scooter.ts",
    "src/play/rides/footwear.ts",
    "src/play/rides/skates.ts",
    "src/play/rides/skis.ts",
    "src/play/rides/snowmobile.ts",
    "src/play/player/bike-rider.ts",
    "src/play/flying/arm-swimming.ts",
    "src/play/flying/balloon.ts",
    "src/play/flying/broomstick.ts",
    "src/play/flying/parachute-canopy.ts",
    "src/play/flying/drone.ts",
    "src/play/flying/jet.ts",
    "src/play/flying/plane.ts",
    "src/play/flying/model-helpers.ts",
  ])
    assert.match(readFileSync(file, "utf8"), /\b(?:moves|solid|figure|garage|shoes)\(/, file);
});
