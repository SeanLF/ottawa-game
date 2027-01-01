import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ready, tries } from "./ready.ts";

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

test("a hall that fails while it is built is cleared and built again after a pause", () => {
  const home = new THREE.Group(),
    told = globalThis.reportError,
    errors: unknown[] = [];
  let now = 0,
    times = 0;
  globalThis.reportError = (error) => {
    errors.push(error);
  };
  const work = tries(
    home,
    function* () {
      times += 1;
      home.add(new THREE.Mesh());
      yield "more";
      if (times < 3) throw new Error("no plan");
    },
    () => now,
  );
  let waits = 0;
  try {
    for (const step of work)
      if (step === "wait") {
        assert.equal(home.children.length, 0);
        now += 100;
        waits += 1;
      }
  } finally {
    globalThis.reportError = told;
  }
  assert.equal(errors.length, 2);
  assert.equal(home.children.length, 1);
  assert.equal(waits, 5 + 10);
});

test("the way in goes before work that began earlier", () => {
  const prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined),
    done: string[] = [],
    job = function* (name: string) {
      yield "wait" as const;
      done.push(name);
    };
  prep.add(job("people before the house"));
  prep.run(20, true);
  prep.first(job("way in"));
  for (let k = 0; k < 3; k += 1) prep.run(20, true);
  assert.deepEqual(done, ["way in", "people before the house"]);
});

test("what a left hall lets go is let go to the end, also when he leaves again before that", () => {
  const prep = ready({ initTexture: () => {} }, new THREE.Scene(), new THREE.Camera(), () => undefined),
    gone: string[] = [],
    clears = function* (visit: string) {
      for (const one of ["walls", "shops"]) {
        yield "wait" as const;
        gone.push(`${visit} ${one}`);
      }
    },
    builds = function* () {
      yield "wait" as const;
      gone.push("built");
    };
  prep.lets(clears("first"));
  prep.run(20);
  prep.add(builds());
  prep.clears(20);
  assert.deepEqual(gone, ["first walls"]);
  prep.stop();
  prep.lets(clears("second"));
  for (let k = 0; k < 9; k += 1) prep.run(20);
  assert.deepEqual(gone, ["first walls", "first shops", "second walls", "second shops"]);
  assert.equal(prep.busy(), false);
});
