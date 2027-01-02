import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferGeometry, MeshBasicMaterial, Scene, StaticDrawUsage } from "three";
import { Bed, ROW } from "./plant-beds.ts";

test("a plant bed uploads changed rows, even when an earlier draw was skipped", () => {
  const bed = new Bed(new Scene(), 2, [[new BufferGeometry(), new MeshBasicMaterial(), null]], "seen", false),
    rows = new Float32Array([1, 2, 3, 4, 6, 7, 8.5, 9, 2, 3, 4, 5, 6, 7, 8, 9]);
  bed.add(rows, 0, 1 / 3);
  bed.add(rows, 1, 2);
  bed.close();
  assert.deepEqual(bed.buffer.updateRanges, [{ start: 0, count: 2 * ROW }]);
  const version = bed.buffer.version;

  bed.count = 0;
  bed.add(rows, 0, 1 / 3);
  bed.close();
  assert.equal(bed.geometries[0].instanceCount, 1);
  assert.equal(bed.buffer.version, version);

  bed.count = 0;
  bed.add(rows, 0, 3);
  bed.close();
  assert.equal(bed.buffer.version, version + 1);
  assert.deepEqual(bed.buffer.updateRanges, [{ start: 0, count: 2 * ROW }]);

  bed.buffer.clearUpdateRanges();
  bed.count = 0;
  bed.add(rows, 0, 3);
  bed.add(rows, 1, 2);
  bed.close();
  assert.equal(bed.geometries[0].instanceCount, 2);
  assert.equal(bed.buffer.version, version + 1);
  assert.equal(bed.buffer.usage, StaticDrawUsage);
});
