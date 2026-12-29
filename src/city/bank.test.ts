import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { bankOf, openSides } from "./bank.ts";

const N = 5,
  land = (): THREE.BufferGeometry => {
    const at = Array.from({ length: N * N }, (_, k) => [k % N, 20, -Math.floor(k / N)]).flat();
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute(
      "drop",
      new THREE.Float32BufferAttribute(
        Array.from({ length: N * N }, (_, k) => k),
        1,
      ),
    );
  };
test("the ground inside the city has no bank, and the block by the station has one to the south", () => {
  assert.equal(bankOf(land(), N, 0, 0), null);
  assert.deepEqual(
    openSides(26, -4).map(({ di, dj }) => [di, dj]),
    [[0, -1]],
  );
});
test("a bank starts at the ground's edge, falls outward on every open side and is seen from above", () => {
  for (const [i, j] of [
    [26, -4],
    [36, 5],
    [30, 16],
    [-23, 0],
    [36, 16],
  ]) {
    const g = bankOf(land(), N, i, j);
    assert.ok(g?.index);
    const p = (k: number) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, g.index?.getX(k) ?? 0);
    for (let k = 0; k < g.index.count; k += 3) {
      const [a, b, c] = [p(k), p(k + 1), p(k + 2)],
        up = b.clone().sub(a).cross(c.clone().sub(a)).y;
      assert.ok(up > 0, `${i} ${j} triangle ${k / 3}`);
      assert.ok([a, b, c].some((v) => v.y === 20) && [a, b, c].some((v) => v.y < 20));
    }
    assert.equal(g.attributes.drop.count, g.attributes.position.count);
  }
});
test("where two banks meet at an outer corner a piece closes the wedge between them", () => {
  const g = bankOf(land(), N, 36, 16);
  assert.ok(g);
  const hit = new THREE.Raycaster(new THREE.Vector3(N - 1 + 3, 99, -(N - 1 + 3)), new THREE.Vector3(0, -1, 0));
  assert.ok(hit.intersectObject(new THREE.Mesh(g)).length > 0);
});
