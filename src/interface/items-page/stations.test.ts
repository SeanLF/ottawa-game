import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { rows as contractRows, leaves, packRows, resolve } from "../../base/design/model-part-schema.ts";
import { type StationInput, station, stationKinds, table, variantOf } from "../../base/design/stations.ts";
import { stationShapes } from "../../place/buildings/landmarks/station-parts.ts";
import { visibleBox } from "./source.ts";
import { stationSize, stationSource } from "./stations.ts";

const shapes = stationShapes(),
  leafShape = new Map(leaves.map((one) => [one.id, one.shape])),
  inputs = (): StationInput[] => [
    ...stationKinds.map((kind) => ({ kind, ...table.kinds[kind] })),
    ...table.list.map(({ kind, width, depth, bays, sign, seed }) => ({ kind, width, depth, bays, sign, seed })),
  ],
  drawnBox = (input: StationInput): THREE.Box3 => {
    const thing = station(input),
      group = new THREE.Group();
    for (const flat of resolve(
      thing.id,
      { variant: variantOf(input.seed), seed: input.seed },
      packRows(contractRows, [thing]),
    )) {
      const shape = leafShape.get(flat.leaf);
      assert.ok(shape, flat.leaf);
      const geometry = shapes.get(shape);
      assert.ok(geometry, shape);
      const mesh = new THREE.Mesh(geometry);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.fromArray(flat.matrix);
      group.add(mesh);
    }
    return visibleBox(group);
  };

test("every station claims the size of the geometry it draws", () => {
  for (const input of inputs()) {
    const box = drawnBox(input),
      wide = box.max.x - box.min.x,
      deep = box.max.z - box.min.z,
      height = box.max.y - Math.min(0, box.min.y),
      size = stationSize(input);
    assert.ok(Math.abs(size.wide - wide) < 1e-6, `${input.kind} ${input.sign} wide`);
    assert.ok(Math.abs(size.deep - deep) < 1e-6, `${input.kind} ${input.sign} deep`);
    assert.ok(Math.abs(size.height - height) < 1e-6, `${input.kind} ${input.sign} height`);
    assert.ok(Math.abs(size.radius - Math.max(wide, deep) / 2) < 1e-6, `${input.kind} ${input.sign} radius`);
  }
});

test("the listed station rows carry the measured size of their station", async () => {
  const listed = new Map((await stationSource.list()).map((one) => [one.id, one]));
  for (const input of inputs()) {
    const id = station(input).id,
      exhibit = listed.get(id),
      size = stationSize(input);
    assert.ok(exhibit, id);
    assert.equal(exhibit.wide, size.wide, id);
    assert.equal(exhibit.deep, size.deep, id);
    assert.equal(exhibit.height, size.height, id);
    assert.equal(exhibit.radius, size.radius, id);
  }
});
