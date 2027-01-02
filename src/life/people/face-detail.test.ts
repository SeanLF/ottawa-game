import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DataTexture } from "three";
import { blended, type Fine } from "./face-detail.ts";
import { packed } from "./geometry-packing.ts";

const face = (x: number): Fine => {
  const geometry = new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array([x, 0, 0, x, 0, 0, x, 0, 0]), 3))
    .setAttribute("normal", new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  geometry
    .setAttribute("kind", new BufferAttribute(new Float32Array([1, 255 - x, 1, 0, 2, 0]), 2))
    .setAttribute("uv", new BufferAttribute(new Float32Array([2 / 3, 0, 1, 0, 2 / 3, 0]), 2));
  for (const name of ["joints", "shares"])
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(12).fill(x), 4));
  return {
    geometry: packed(geometry),
    goes: new DataTexture(),
    balls: [],
    spans: new DataTexture(),
  } as unknown as Fine;
};

test("a mixed head has the edge of the one who lends the hair, the middle of the face, and the eyes of the face wherever they are", () => {
  const one = face(1),
    other = face(3),
    both = blended(one, other, (u) => u);
  assert.deepEqual(
    [0, 1, 2].map((k) => both.geometry.getAttribute("position").getX(k)),
    [3, 1, 1],
  );
  assert.equal(both.geometry.getAttribute("shares").getW(0), 254);
  assert.equal(both.goes, one.goes);
  assert.equal(both.geometry.getAttribute("joints").getX(0), 3);
  assert.equal(one.geometry.getAttribute("position").getX(0), 1);
});
