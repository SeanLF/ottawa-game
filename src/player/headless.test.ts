import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { headless, without } from "./headless.ts";

/** One triangle a bone, and one that hangs half on the chest and half on the neck. */
const NAMES = ["pelvis", "spine_05", "neck_01", "head", "hand_l"], RIGS = [[[0, 1]], [[1, 1]], [[2, 1]], [[3, 1]], [[4, 1]], [[1, 0.5], [2, 0.5]]];
const shape = (): BufferGeometry => { const g = new BufferGeometry(), all = RIGS.flatMap((r) => [r, r, r]); g.setAttribute("joints", new BufferAttribute(new Float32Array(all.flatMap((r) => [0, 1, 2, 3].map((q) => r[q]?.[0] ?? 0))), 4)); g.setAttribute("shares", new BufferAttribute(new Float32Array(all.flatMap((r) => [0, 1, 2, 3].map((q) => r[q]?.[1] ?? 0))), 4)); return g; };
test("head and neck are left out, and everything he can see of himself stays", () => { assert.deepEqual(without(shape(), new Set([2, 3])).filter((_, k) => k % 3 === 0).map((v) => v / 3), [0, 1, 4, 5]); });
test("from behind he has his head again, and each shape is cut once", () => {
  const cuts = headless(NAMES), full = shape(), mesh = new Mesh(full);
  cuts(mesh, true);
  const own = mesh.geometry;
  assert.notEqual(own, full);
  cuts(mesh, true);
  assert.equal(mesh.geometry, own);
  cuts(mesh, false);
  assert.equal(mesh.geometry, full);
  cuts(mesh, true);
  assert.equal(mesh.geometry, own);
});
