import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { cardsIn, firstCards, sparser } from "./leaf-thinning.ts";

const crown = (cards: number): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry(),
    at = Array.from({ length: cards }, (_, k) => [k * 9, 0, 0, k * 9 + 1, 0, 0, k * 9 + 1, 1, 0, k * 9, 1, 0]).flat();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  return g.setIndex(Array.from({ length: cards }, (_, k) => [0, 1, 2, 0, 2, 3].map((q) => k * 4 + q)).flat());
};
test("two triangles that share corners are one leaf card, in whatever order they come", () =>
  assert.deepEqual(
    cardsIn([0, 1, 2, 4, 5, 6, 0, 2, 3, 4, 6, 7], 8).map((c) => new Set(c).size),
    [4, 4],
  ));
test("a far crown keeps one card of four, whole, wider and in its own place", () => {
  const far = sparser(crown(8), 4, 2),
    index = [...(far.index?.array ?? [])],
    corner = new THREE.Vector3().fromBufferAttribute(far.attributes.position as THREE.BufferAttribute, 16);
  assert.equal(index.length, 2 * 6);
  assert.deepEqual([...new Set(index)], [0, 1, 2, 3, 16, 17, 18, 19]);
  assert.deepEqual(corner.toArray(), [4 * 9 - 0.5, -0.5, 0]);
});
test("a crown throws its shadow with the first of its cards, whole, and with all when nothing is left out", () => {
  const all = crown(10),
    some = firstCards(all, 0.3);
  assert.equal(firstCards(all, 1), all);
  assert.deepEqual([...(some.index?.array ?? [])], [...(all.index?.array ?? [])].slice(0, 3 * 6));
  assert.equal(some.attributes.position, all.attributes.position);
});
