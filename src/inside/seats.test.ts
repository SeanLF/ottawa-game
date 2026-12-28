import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import rows from "./seats.json" with { type: "json" };
import { kinds, seat } from "./seats.ts";

type Row = { width: number; depth: number; seatHeight: number };

const box = (g: THREE.BufferGeometry): THREE.Box3 => {
  g.computeBoundingBox();
  assert.ok(g.boundingBox);
  return g.boundingBox;
};

const topAt = (g: THREE.BufferGeometry): number => {
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld();
  const [hit] = new THREE.Raycaster(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0)).intersectObject(mesh);
  assert.ok(hit, "no seat surface at the centre");
  return hit.point.y;
};

const arrays = (g: THREE.BufferGeometry): number[] => {
  const position = g.getAttribute("position");
  const colour = g.getAttribute("color");
  const index = g.index;
  return [
    ...Array.from(position.array),
    ...(colour ? Array.from(colour.array) : []),
    ...(index ? Array.from(index.array) : []),
  ];
};

for (const kind of kinds) {
  const row = (rows as Record<string, Row>)[kind];
  test(`${kind} stands on the floor and keeps its row size`, () => {
    const g = seat(kind, 17);
    const bounds = box(g);
    assert.ok(Math.abs(bounds.min.y) <= 0.001, `lowest point ${bounds.min.y}`);
    assert.ok(bounds.max.x - bounds.min.x <= row.width + 0.001, `too wide ${bounds.max.x - bounds.min.x}`);
    assert.ok(bounds.max.x - bounds.min.x >= row.width - 0.001, `too narrow ${bounds.max.x - bounds.min.x}`);
    assert.ok(bounds.max.z - bounds.min.z <= row.depth + 0.001, `too deep ${bounds.max.z - bounds.min.z}`);
    assert.ok(Math.abs(topAt(g) - row.seatHeight) <= 0.001, `seat top ${topAt(g)} not ${row.seatHeight}`);
    const triangles = (g.index?.count ?? g.getAttribute("position").count) / 3;
    assert.ok(triangles <= 900, `${triangles} triangles`);
  });
  test(`${kind} repeats its seed and changes with another`, () => {
    const same = [seat(kind, 23), seat(kind, 23)];
    assert.deepEqual(arrays(same[0]), arrays(same[1]));
    const other = seat(kind, 24);
    assert.notDeepEqual(arrays(same[0]), arrays(other));
  });
}
