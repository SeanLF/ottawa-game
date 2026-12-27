import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { headless, without } from "./headless.ts";

/** One triangle a bone, and one that hangs half on the chest and half on the neck. */
const NAMES = ["pelvis", "spine_05", "neck_01", "head", "hand_l"],
  RIGS = [
    [[0, 1]],
    [[1, 1]],
    [[2, 1]],
    [[3, 1]],
    [[4, 1]],
    [
      [1, 0.5],
      [2, 0.5],
    ],
  ];
const shape = (): BufferGeometry => {
  const g = new BufferGeometry(),
    all = RIGS.flatMap((r) => [r, r, r]);
  g.setAttribute(
    "joints",
    new BufferAttribute(new Float32Array(all.flatMap((r) => [0, 1, 2, 3].map((q) => r[q]?.[0] ?? 0))), 4),
  );
  g.setAttribute(
    "shares",
    new BufferAttribute(new Float32Array(all.flatMap((r) => [0, 1, 2, 3].map((q) => r[q]?.[1] ?? 0))), 4),
  );
  return g;
};
test("head and neck are left out, and everything he can see of himself stays", () => {
  assert.deepEqual(
    without(shape(), new Set([2, 3]))
      .filter((_, k) => k % 3 === 0)
      .map((v) => v / 3),
    [0, 1, 4, 5],
  );
});
test("from behind he has his head again, and each shape is cut once", () => {
  const cuts = headless(NAMES),
    full = shape(),
    mesh = new Mesh(full);
  cuts(mesh, "headless");
  const own = mesh.geometry;
  assert.notEqual(own, full);
  cuts(mesh, "headless");
  assert.equal(mesh.geometry, own);
  cuts(mesh, "whole");
  assert.equal(mesh.geometry, full);
  cuts(mesh, "headless");
  assert.equal(mesh.geometry, own);
});
test("out of a window only his right arm is seen", () => {
  const mesh = new Mesh(shape());
  headless(["pelvis", "spine_05", "upperarm_r", "hand_r", "hand_l"])(mesh, "arm");
  assert.deepEqual(
    Array.from(mesh.geometry.index?.array ?? [])
      .filter((_, k) => k % 3 === 0)
      .map((v) => v / 3),
    [2, 3, 5],
  );
});
test("with something in his hands his arms are left out as well, whatever was seen before", () => {
  const cuts = headless(NAMES),
    full = shape(),
    mesh = new Mesh(full),
    left = (): number[] =>
      Array.from(mesh.geometry.index?.array ?? [])
        .filter((_, k) => k % 3 === 0)
        .map((v) => v / 3);
  cuts(mesh, "headless");
  cuts(mesh, "armless");
  assert.deepEqual(left(), [0, 1, 5]);
  cuts(mesh, "headless");
  assert.deepEqual(left(), [0, 1, 4, 5]);
});
