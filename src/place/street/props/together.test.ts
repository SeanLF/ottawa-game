import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { idsIn, listsOf } from "../../../base/drawing/batch.ts";
import { addSlot, bedOf, setSlot } from "./instance-batches.ts";
import rows from "./prop-rows.json" with { type: "json" };

const SHAPES = 12,
  MIXED = Array.from({ length: SHAPES * 20 }, (_, k) => k % SHAPES),
  still = new THREE.Matrix4(),
  stand = (order: readonly number[] = MIXED) => {
    const paint = new THREE.MeshBasicMaterial(),
      bed = bedOf(new THREE.Scene(), "today", paint),
      { mesh } = bed,
      lists = listsOf(mesh),
      shapes = Array.from({ length: Math.max(...order) + 1 }, (_, k) =>
        mesh.addGeometry(new THREE.PlaneGeometry(1, 1, k + 1)),
      ),
      slots = order.map((shape) => addSlot(bed, shapes[shape], still)),
      draws = (eye: THREE.Camera = new THREE.PerspectiveCamera()) => {
        lists._updateDrawParameters(eye, mesh.geometry, paint, "merged", lists._indirectTexture);
        let from = 0;
        return Array.from({ length: lists._mergedDrawCount }, (_, k) => {
          const many = lists._mergedDrawInstanceCounts[k],
            ids = [...idsIn(lists._indirectTexture).subarray(from, from + many)];
          from += many;
          return { start: lists._mergedDrawStarts[k], count: lists._mergedDrawCounts[k], ids };
        });
      },
      right = (list: ReturnType<typeof draws>) => {
        for (const { start, count, ids } of list)
          for (const id of ids) {
            const range = mesh.getGeometryRangeAt(mesh.getGeometryIdAt(id))!;
            assert.equal(start, range.start * mesh.geometry.index!.array.BYTES_PER_ELEMENT);
            assert.equal(count, range.count);
          }
        assert.deepEqual(
          list.flatMap(({ ids }) => ids).sort((a, b) => a - b),
          slots.filter((id) => mesh.getVisibleAt(id)),
        );
      };
    return { bed, shapes, slots, draws, right };
  };

test("copies of one shape that stand mixed with others take one draw for each shape", () => {
  const { draws, right } = stand(),
    list = draws();
  right(list);
  assert.equal(list.length, SHAPES);
});

test("the things of the street take one draw for each model in each world", () => {
  for (const world of ["today", "both"]) {
    const mine = rows.filter((row) => row.world === world).map((row) => row.model),
      models = [...new Set(mine)],
      { draws, right } = stand(mine.map((model) => models.indexOf(model))),
      list = draws();
    right(list);
    assert.equal(list.length, models.length, world);
  }
});

test("the shadow that follows the picture gets the same draws", () => {
  const { draws } = stand();
  assert.deepEqual(draws(), draws(new THREE.OrthographicCamera()));
});

test("each draw names the pieces of its own shape after things are hidden and change size", () => {
  const { bed, shapes, slots, draws, right } = stand();
  for (let step = 1; step < 60; step += 1) {
    const slot = slots[(step * 37) % slots.length];
    if (step % 3) setSlot(bed, slot, shapes[(step * 5) % SHAPES]);
    else bed.mesh.setVisibleAt(slot, step % 2 === 0);
    const list = draws();
    right(list);
    assert.ok(list.length <= SHAPES, `${list.length} draws for ${SHAPES} shapes`);
  }
});
