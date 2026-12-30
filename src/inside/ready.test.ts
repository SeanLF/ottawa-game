import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ready } from "./ready.ts";

test("room pieces are dressed and their textures initialized before attachment", () => {
  const scene = new THREE.Scene(),
    home = new THREE.Group(),
    texture = new THREE.DataTexture(),
    skin = new THREE.MeshBasicMaterial({ map: texture }),
    mesh = new THREE.Mesh(new THREE.BoxGeometry()),
    seen: THREE.Texture[] = [];
  texture.needsUpdate = true;
  scene.add(home);
  const prep = ready(
    {
      initTexture: (value) => {
        assert.equal(mesh.parent, null);
        seen.push(value);
      },
    },
    scene,
    new THREE.Camera(),
    () => skin,
  );
  prep.add(prep.into(home)(mesh));
  prep.run(20, true);
  assert.equal(mesh.parent, home);
  assert.equal(mesh.material, skin);
  assert.deepEqual(seen, [texture]);
  assert.equal(prep.busy(), false);
});

test("adding pieces costs no frame each", () => {
  const home = new THREE.Group(),
    prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined);
  prep.add(
    (function* () {
      for (let k = 0; k < 50; k += 1) yield* prep.into(home)(new THREE.Mesh());
    })(),
  );
  prep.run(5000);
  assert.equal(home.children.length, 50);
  assert.equal(prep.busy(), false);
});

test("entry waits for the new batch of room shaders", async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.Camera(),
    mesh = new THREE.Mesh(),
    compiled: THREE.Mesh[][] = [],
    waiting = Promise.withResolvers<void>(),
    prep = ready(
      { initTexture: () => {} },
      scene,
      camera,
      () => undefined,
      (room, eye, batch) => {
        assert.equal(room, scene);
        assert.equal(eye, camera);
        compiled.push(batch);
        return waiting.promise;
      },
    );
  prep.add(prep.into(scene)(mesh), prep.shaders());
  prep.run(20, true);
  assert.deepEqual(compiled, [[mesh]]);
  assert.equal(prep.busy(), true);
  waiting.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  prep.run(20, true);
  assert.equal(prep.busy(), false);
  prep.add(prep.shaders());
  prep.run(20, true);
  assert.equal(compiled.length, 1);
});
