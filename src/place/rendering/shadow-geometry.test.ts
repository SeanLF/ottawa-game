import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { headless } from "../../play/player/headless.ts";
import { casts } from "./shadow-geometry.ts";

const body = (): BufferGeometry =>
  new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(18), 3))
    .setAttribute(
      "joints",
      new BufferAttribute(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), 3),
    )
    .setAttribute("shares", new BufferAttribute(new Float32Array(Array.from({ length: 6 }, () => [1, 0, 0]).flat()), 3))
    .setIndex([0, 1, 2, 3, 4, 5]);
const drawn = (mesh: Mesh, casting: boolean): number => {
  let faces = 0;
  casts(mesh, mesh.geometry, casting, (shape) => {
    assert.equal(mesh.geometry, shape);
    faces = (shape.index?.count ?? 0) / 3;
  });
  return faces;
};
test("in first person the body has no head, but its shadow does", () => {
  const mesh = new Mesh(body()),
    cut = headless(["pelvis", "head"]);
  cut(mesh, "headless");
  assert.deepEqual([drawn(mesh, false), drawn(mesh, true), drawn(mesh, false)], [1, 2, 1]);
  cut(mesh, "whole");
  assert.deepEqual([drawn(mesh, false), drawn(mesh, true)], [2, 2]);
});
