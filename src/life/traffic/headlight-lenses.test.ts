import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BASE, fits, fitted, PRESENT } from "../../../tools/models/lens-fit.ts";
import { lensSettings } from "../../base/contracts/vehicles.ts";
import { type Depths, ENDS, lensed } from "./headlight-lenses.ts";
import baked from "./lens-depths.json" with { type: "json" };

const painted = (g: THREE.BufferGeometry, mark = 0.5): THREE.BufferGeometry => {
  const n = g.getAttribute("position").count;
  g.deleteAttribute("uv");
  return g
    .setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(mark), 4))
    .setAttribute("gear", new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4))
    .setAttribute("joint", new THREE.Float32BufferAttribute(new Float32Array(n), 1));
};

for (const [id, row] of Object.entries(lensSettings.models)) {
  test(`${id} glows on mirrored panes at their recorded depth`, () => {
    const panes = Object.entries(row).flatMap(([, [x, y, z, w, h]]) =>
        [-1, 1].map((side) => painted(new THREE.PlaneGeometry(w + 0.001, h + 0.001).translate(side * x, y, z))),
      ),
      body = mergeGeometries([painted(new THREE.BoxGeometry(4, 4, 2).translate(0, 2, 0)), ...panes]),
      g = lensed(body, id, fitted(body, id)),
      at = g.getAttribute("position"),
      color = g.getAttribute("color");
    for (const end of ["head", "tail"] as const) {
      const pane = row[end],
        glow = Array.from({ length: at.count }, (_, i) => i).filter((i) => color.getW(i) === lensSettings[end][3]);
      assert.equal(glow.length, pane ? 32 : 0);
      if (!pane) continue;
      const [x, y, z, w, h] = pane;
      for (const i of glow) {
        const ellipse = ((Math.abs(at.getX(i)) - x) / (w / 2)) ** 2 + ((at.getY(i) - y) / (h / 2)) ** 2;
        assert.ok(ellipse <= 1.0001);
        assert.ok(Math.abs(at.getZ(i) - z) < 0.01);
        assert.ok(glow.some((j) => Math.abs(at.getX(i) + at.getX(j)) < 0.00001 && at.getY(i) === at.getY(j)));
      }
    }
  });
}

test("an unlisted model and a body without panes keep their existing geometry", () => {
  const g = painted(new THREE.BoxGeometry());
  assert.equal(lensed(g, "horse", {}), g);
  assert.equal(lensed(g, "sedan", fitted(g, "sedan")), g);
  assert.equal(lensed(g, "sedan", undefined), g);
});

const AGAIN = "run `mise run lenses`";

test("the baked lamp depths were fitted to today's lens rows", () => {
  assert.deepEqual(baked.rows, lensSettings.models, AGAIN);
});

test("the baked lamp depths are within 1 mm of a new fit to every model", {
  skip: PRESENT ? false : `needs the city data in ${BASE.pathname}`,
}, async () => {
  const now = await fits(),
    kept = baked.bodies as Record<string, Depths>;
  assert.deepEqual(Object.keys(kept), Object.keys(now), AGAIN);
  for (const [key, fit] of Object.entries(now))
    for (const end of ENDS) {
      const want = fit[end]?.flat() ?? [],
        have = kept[key][end]?.flat() ?? [];
      assert.equal(have.length, want.length, `${key} ${end}: ${AGAIN}`);
      want.forEach((z, i) => assert.ok(Math.abs(z - have[i]) <= 0.001, `${key} ${end}: ${AGAIN}`));
    }
});
