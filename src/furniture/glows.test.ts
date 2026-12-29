import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { glowsOf } from "./glows.ts";

const bulb = (x: number, y: number, rgb = [1, 0.8, 0.5]): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(0.05, 6, 4).translate(x, y, 0),
      n = g.attributes.position.count;
    return g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * 3 }, (_, k) => rgb[k % 3]),
        3,
      ),
    );
  },
  hung = (...bulbs: THREE.BufferGeometry[]): THREE.Group => {
    const group = new THREE.Group();
    for (const one of bulbs) {
      const mesh = new THREE.Mesh(one);
      mesh.name = "glow";
      group.add(mesh);
    }
    return group;
  };
test("the light hangs where the bulb is", () => {
  const [light, ...rest] = glowsOf(hung(bulb(0.7, 2.2)), "fixture");
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(Math.hypot(light.at[0] - 0.7, light.at[1], light.at[2] - 2.2) - 0.05) < 1e-5);
});
test("a garland gives light along its whole length", () => {
  const lights = glowsOf(hung(...Array.from({ length: 11 }, (_, k) => bulb(k, 3))), "fixture");
  assert.equal(lights.length, 4);
  assert.ok(lights[0].at[0] < 2 && lights[3].at[0] > 8);
});
test("a dim screen is no lamp, and a chair has no light", () => {
  assert.deepEqual(glowsOf(hung(bulb(0, 1, [0.2, 0.6, 0.6])), "fixture"), []);
  assert.deepEqual(glowsOf(new THREE.Mesh(new THREE.BoxGeometry()), "chair"), []);
});
