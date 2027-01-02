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
  for (const _ of release(taken([home]), [plain, wood], [])) assert.equal(home.children.length, 0);
  assert.deepEqual(gone, new Set([own, many, picture, plain, wood]));
  assert.equal(home.children.length, 0);
});

test("what others put into the room stays there whole", () => {
  const { gone, sees } = watched(),
    scene = new THREE.Scene(),
    home = new THREE.Group(),
    skin = new THREE.MeshBasicMaterial(),
    goose = new THREE.Mesh(sees(new THREE.BoxGeometry()), skin),
    guards = sees(new THREE.InstancedMesh(goose.geometry, skin, 2));
  scene.add(home);
  scene.add(goose, guards);
  home.add(new THREE.Mesh());
  for (const _ of release(taken([home]), [], []));
  assert.deepEqual(scene.children, [home, goose, guards]);
  assert.equal(home.children.length, 0);
  assert.equal(gone.size, 0);
});
