import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MOVING, moves, shown, without } from "./moves.ts";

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
