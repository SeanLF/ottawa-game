import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { lightOf } from "./light.ts";

test("a tree far away has a quarter of the cards, from its foot to its top, and each about its old middle", () => {
  const at: number[] = [],
    index: number[] = [];
  for (let n = 0; n < 40; n += 1) {
    const y = n / 40;
    at.push(-0.1, y, 0, 0.1, y, 0, 0.1, y + 0.1, 0, -0.1, y + 0.1, 0);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + n * 4));
  }
  const from = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(at), 3));
  from.setIndex(index);
  const made = lightOf(from),
    used = [...new Set(made.index!.array)],
    y = used.map((k) => made.attributes.position.getY(k)),
    x = used.map((k) => made.attributes.position.getX(k));
  assert.equal(made.index!.count, from.index!.count / 4);
  assert.ok(Math.min(...y) < 0.15 && Math.max(...y) > 0.9);
  assert.ok(Math.abs(x.reduce((a, b) => a + b, 0)) < 1e-6 && Math.max(...x) > 0.15);
  assert.equal(from.index!.count, 240);
});
