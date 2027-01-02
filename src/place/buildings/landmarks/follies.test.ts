import assert from "node:assert/strict";
import test from "node:test";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { insidePolygon } from "../../../base/design/polygon-math.ts";
import { folly, PLACE, WALLS } from "./follies.ts";

import { sheet } from "./mesh-sheet.ts";

test("the player gets in through the open gap and cannot walk through the rubble front wall", () => {
  const blocked = (x: number, y: number) => WALLS.some((r) => insidePolygon(r, PLACE[0] + x, PLACE[1] + y));
  for (let y = -6; y <= 0; y += 0.1) for (const x of [2.55, 2.8, 3.05]) assert.equal(blocked(x, y), false);
  for (const x of [-5, -4, -3, -2, 0, 1.5, 4.5, 5.5]) assert.equal(blocked(x, -5), true);
  for (const fine of [true, false]) {
    const s = sheet(...PLACE);
    folly(s, ...PLACE, fine);
    const h = s.heap.solid;
    assert.ok(h.index.length / 3 < (fine ? 25000 : 2000));
    assert.ok(h.at.every(Number.isFinite));
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(h.at, 3));
    geometry.setIndex(h.index);
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
    mesh.updateMatrixWorld();
    const hits = (x: number) =>
      new Raycaster(new Vector3(x, 1.5, 6), new Vector3(0, 0, -1), 0, 2).intersectObject(mesh);
    assert.equal(hits(2.75).length, 0, "the open gap has no arch or wall at head height");
    assert.ok(hits(-5.8).length > 0, "the front corner blocks the player");
    assert.ok(hits(1.5).length > 0, "the front pier blocks the player");
    geometry.dispose();
  }
});
