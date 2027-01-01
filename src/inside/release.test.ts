import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { lasting, release, taken } from "./release.ts";

const watched = () => {
  const gone = new Set<object>();
  return {
    gone,
    sees: <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture | THREE.InstancedMesh>(one: T): T => {
      (one as THREE.EventDispatcher<{ dispose: object }>).addEventListener("dispose", () => gone.add(one));
      return one;
    },
  };
};

test("what a place made is let go, what other places use stays", () => {
  const { gone, sees } = watched(),
    own = sees(new THREE.BoxGeometry()),
    leaf = sees(new THREE.BoxGeometry()),
    picture = sees(new THREE.Texture()),
    bark = sees(new THREE.Texture()),
    plain = sees(new THREE.MeshStandardMaterial({ map: picture })),
    wood = sees(new THREE.MeshStandardMaterial({ map: bark })),
    many = sees(new THREE.InstancedMesh(leaf, wood, 3)),
    home = new THREE.Group().add(new THREE.Mesh(own, plain), new THREE.Group().add(many));
  lasting.add(leaf).add(bark);
  for (const _ of release(taken(new THREE.Scene(), new Set(), [home]), [plain, wood], []))
    assert.equal(home.children.length, 0);
  assert.deepEqual(gone, new Set([own, many, picture, plain, wood]));
  assert.equal(home.children.length, 0);
});

test("the doors stay in an emptied place, the people do not", () => {
  const { gone, sees } = watched(),
    scene = new THREE.Scene(),
    door = new THREE.Mesh(),
    shape = sees(new THREE.BoxGeometry()),
    crowd = sees(new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial(), 2));
  scene.add(door);
  const stays = new Set<THREE.Object3D>(scene.children);
  scene.add(crowd, new THREE.HemisphereLight());
  const out = taken(scene, stays, []);
  assert.deepEqual(scene.children, [door]);
  for (const _ of release(out, [], []));
  assert.deepEqual(gone, new Set([crowd]));
});
