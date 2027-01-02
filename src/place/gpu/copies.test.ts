import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { copiesOf, counted } from "./copies.ts";

const many = (count: number) =>
  new THREE.InstancedBufferGeometry().setAttribute(
    "at",
    new THREE.InstancedBufferAttribute(new Float32Array(count), 1),
  );
test("a shape that names no number of copies is drawn once for each row it has, never without end", () => {
  let seen = 0;
  const shape = many(7) as THREE.InstancedBufferGeometry;
  counted(shape, () => {
    seen = shape.instanceCount;
  });
  assert.equal(seen, 7);
  assert.equal(shape.instanceCount, Number.POSITIVE_INFINITY, "more rows later still count");
  assert.equal(copiesOf(new THREE.InstancedBufferGeometry()), 1);
});
test("a shape with no rows is not drawn, and a plain shape is drawn as it is", () => {
  let drawn = 0;
  counted(many(0), () => (drawn += 1));
  assert.equal(drawn, 0);
  counted(new THREE.BoxGeometry(), () => (drawn += 1));
  assert.equal(drawn, 1);
});
