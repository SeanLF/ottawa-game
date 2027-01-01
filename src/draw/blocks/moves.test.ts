import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { MOVING, movingBranches, moves, shown, without } from "./moves.ts";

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
    "src/rides/board.ts",
    "src/rides/carriage.ts",
    "src/rides/dogs.ts",
    "src/rides/dogsled.ts",
    "src/rides/horse.ts",
    "src/rides/monowheel.ts",
    "src/rides/motorcycle.ts",
    "src/rides/scooter.ts",
    "src/rides/shoes.ts",
    "src/rides/skates.ts",
    "src/rides/skis.ts",
    "src/rides/snowmobile.ts",
    "src/player/cycle.ts",
    "src/fly/arms.ts",
    "src/fly/balloon.ts",
    "src/fly/broom.ts",
    "src/fly/canopy.ts",
    "src/fly/drone.ts",
    "src/fly/jet.ts",
    "src/fly/plane.ts",
    "src/fly/parts.ts",
  ])
    assert.match(readFileSync(file, "utf8"), /\b(?:moves|solid|figure|garage|shoes)\(/, file);
});
