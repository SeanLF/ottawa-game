import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { ready } from "./ready.ts";

const hall = () => {
  const scene = new THREE.Scene(),
    home = new THREE.Group(),
    drawn = new Set<THREE.Object3D>();
  let done = (): void => {};
  home.visible = false;
  scene.add(home, new THREE.DirectionalLight());
  const prep = ready(
    {
      initTexture: () => {},
      compile: (_, lens) => {
        scene.traverseVisible((o) => {
          if (o instanceof THREE.Mesh && o.layers.test(lens.layers)) drawn.add(o);
        });
        return new Set();
      },
      compileAsync: (s) =>
        new Promise((yes) => {
          done = () => yes(s);
        }),
    },
    scene,
    new THREE.PerspectiveCamera(),
    () => undefined,
  );
  return { prep, home, drawn, done: () => done() };
};
const mesh = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());

test("a hall is ready only when each of its meshes was drawn once out of sight and the graphics card has finished", async () => {
  const { prep, home, drawn, done } = hall(),
    group = new THREE.Group().add(...Array.from({ length: 20 }, mesh));
  let open = false;
  prep.add(
    (function* () {
      yield* prep.into(home)(group);
      yield* prep.warm();
      open = true;
    })(),
  );
  for (let k = 0; k < 5; k += 1) prep.run(20, true);
  assert.equal(drawn.size, 20);
  assert.equal(open, false);
  done();
  await new Promise((yes) => setTimeout(yes, 0));
  prep.run(20, true);
  assert.equal(open, true);
  assert.equal(home.visible, false);
  assert.ok(group.children.every((m) => m.layers.mask === 1 && m.frustumCulled));
});

test("adding pieces costs no frame each", () => {
  const { prep, home } = hall();
  prep.add(
    (function* () {
      for (let k = 0; k < 50; k += 1) yield* prep.into(home)(mesh());
    })(),
  );
  prep.run(50);
  assert.equal(home.children.length, 50);
  assert.equal(prep.busy(), false);
});
