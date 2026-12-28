import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { lensed } from "./lenses.ts";

const body = (): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(2, 1.5, 5).translate(0, 0.75, 0),
    n = g.getAttribute("position").count;
  g.deleteAttribute("uv");
  return g
    .setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 4).fill(0.5), 4))
    .setAttribute("gear", new THREE.BufferAttribute(new Float32Array(n * 4), 4))
    .setAttribute("joint", new THREE.BufferAttribute(new Float32Array(n), 1));
};
const lamps = (g: THREE.BufferGeometry, front: boolean): number[] => {
  const color = g.getAttribute("color"),
    at = g.getAttribute("position");
  return Array.from({ length: color.count }, (_, k) => k)
    .filter((k) => (front ? Math.abs(color.getW(k) - 0.75) < 0.01 : color.getW(k) === 1))
    .map((k) => at.getZ(k));
};

test("a car without lamps gets white ones in front and red ones behind", () => {
  const g = lensed(body(), "sedan");
  assert.ok(lamps(g, true).length > 0 && lamps(g, true).every((z) => z > 2.5));
  assert.ok(lamps(g, false).length > 0 && lamps(g, false).every((z) => z < -2.5));
});

test("lamps that exist are not doubled, and a model without a row is left alone", () => {
  const once = lensed(body(), "sedan"),
    plain = body();
  assert.equal(lensed(once, "sedan"), once);
  assert.equal(lensed(plain, "horse"), plain);
});

test("a bright plate or pipe behind does not shine like a headlamp", () => {
  const g = body(),
    at = g.getAttribute("position"),
    color = g.getAttribute("color");
  for (let k = 0; k < at.count; k += 1) if (at.getZ(k) < 0) color.setW(k, 0.75);
  assert.ok(lamps(lensed(g, "sedan"), true).every((z) => z > 0));
});

test("a hatchback without baked light tags gets the same working lenses as other cars", () => {
  const g = lensed(body(), "hatch");
  assert.ok(lamps(g, true).length > 0);
  assert.ok(lamps(g, false).length > 0);
});
