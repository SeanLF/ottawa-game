import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { shadesHim, sight, sightOf } from "./visibility-culling.ts";

const bed = () => {
  const on: boolean[] = [];
  let calls = 0;
  return {
    on,
    calls: () => calls,
    setVisibleAt: (k: number, v: boolean) => {
      on[k] = v;
      calls += 1;
    },
  };
};
const city = () => {
  const b = bed(),
    blocks = new Map<string, { held: never[]; x: number; y: number; k: number }>();
  let k = 0;
  for (let i = -6; i <= 6; i += 1)
    for (let j = -6; j <= 6; j += 1) {
      const x = i * 128 + 64,
        y = j * 128 + 64;
      b.on[k] = true;
      blocks.set(`${i},${j}`, {
        x,
        y,
        k,
        held: [
          { bed: b, geometry: k, instance: k, ball: new THREE.Sphere(new THREE.Vector3(x, 20, -y), 110) },
        ] as never[],
      });
      k += 1;
    }
  return { b, blocks };
};
const eye = (look: number, x = 0, y = 0, high = 2, tilt = 0) => {
  const c = new THREE.PerspectiveCamera(68, 16 / 9, 0.12, 2600);
  c.position.set(x, high, -y);
  c.lookAt(x + Math.cos(look), high + tilt, -(y + Math.sin(look)));
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  return c;
};
const cast = { x: 0, y: 0, r: 170 };

test("no corner of a block that is in the picture is ever hidden, at any step of a turn, on the ground and from the air", () => {
  for (const [high, tilt] of [
    [2, 0],
    [77, -0.6],
    [77, 0.1],
  ]) {
    const { b, blocks } = city(),
      s = sightOf<{ held: never[]; x: number; y: number; k: number }>(),
      at = new THREE.Vector3();
    for (let turn = 0; turn < 7; turn += 0.02) {
      const c = eye(turn, turn, 0, high, tilt);
      s.step(blocks.values(), c, cast, 1);
      for (const o of blocks.values())
        if (!b.on[o.k])
          for (const [u, v] of [
            [-64, -64],
            [64, -64],
            [-64, 64],
            [64, 64],
            [0, 0],
          ])
            for (const z of [0, 60]) {
              at.set(o.x + u, z, -(o.y + v)).project(c);
              assert.ok(
                !(Math.abs(at.x) < 1 && Math.abs(at.y) < 1 && at.z < 1 && at.z > -1),
                `block ${o.x},${o.y} at ${turn.toFixed(2)}`,
              );
            }
    }
  }
});
test("more than a third of the city is hidden, but never what throws a shadow", () => {
  const { b, blocks } = city(),
    s = sightOf<{ held: never[] }>();
  s.step(blocks.values(), eye(0), cast, 1);
  const hidden = b.on.filter((v) => !v).length;
  assert.ok(hidden > blocks.size / 3, `${hidden} of ${blocks.size}`);
  for (const o of blocks.values()) if (Math.hypot(o.x, o.y) < cast.r) assert.ok(b.on[o.k]);
});
test("standing still writes no list, and a new block is looked at", () => {
  const { b, blocks } = city(),
    s = sightOf<{ held: never[] }>(),
    c = eye(0);
  s.step(blocks.values(), c, cast, 1);
  const calls = b.calls();
  for (let k = 0; k < 50; k += 1) s.step(blocks.values(), c, cast, 1);
  assert.equal(b.calls(), calls);
  blocks.set("-9,0", {
    ...blocks.get("-6,0")!,
    held: [
      { bed: b, geometry: 200, instance: 200, ball: new THREE.Sphere(new THREE.Vector3(-1100, 20, 0), 110) },
    ] as never[],
  });
  s.step(blocks.values(), c, cast, 2);
  assert.equal(b.on[200], false);
});
test("inside a hall everything stands again", () => {
  const { b, blocks } = city(),
    s = sightOf<{ held: never[] }>();
  s.step(blocks.values(), eye(0), cast, 1);
  s.step(blocks.values(), null, cast, 1);
  assert.ok(b.on.every(Boolean));
});

test("a block without batch pieces hides and returns as a group, including for shadows", () => {
  const group = new THREE.Group(),
    block = { group, held: [] };
  const s = sightOf<typeof block>(() => new THREE.Sphere(new THREE.Vector3(-800, 0, 0), 140));
  s.step([block], eye(0), cast, 1);
  assert.equal(group.visible, false);
  s.step([block], eye(0), { ...cast, x: -800 }, 2);
  assert.equal(group.visible, true);
  s.step([block], eye(0), cast, 3);
  assert.equal(group.visible, false);
  s.step([block], null, cast, 3);
  assert.equal(group.visible, true);
});

test("a block far from the shadows does not ask for them again, because each one redrew them eight times a second", () => {
  const cast = { x: 0, y: 0, r: 170 };
  assert.equal(shadesHim(400, cast), false);
  assert.equal(shadesHim(0, cast), true);
  assert.equal(shadesHim(180, cast), true);
  assert.equal(shadesHim(400, null), true);
});

test("of a block that is half in the picture, only the pieces in the picture are drawn for it", () => {
  const ball = (x: number) => new THREE.Sphere(new THREE.Vector3(x, 2, 0), 10),
    block = { pieces: [ball(200), ball(-200)] },
    drawn: boolean[] = [],
    s = sight<typeof block>(
      () => new THREE.Sphere(new THREE.Vector3(0, 0, 0), 250),
      () => {},
      (b, seen) => {
        b.pieces.forEach((piece, k) => {
          drawn[k] = seen(piece);
        });
      },
    );
  s.step([block], eye(0), cast, 1);
  assert.deepEqual(drawn, [true, false]);
  s.step([block], null, cast, 1);
  assert.deepEqual(drawn, [true, true]);
});
