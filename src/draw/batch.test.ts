import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { appear, hold, release, shades } from "./batch.ts";

const scene = new THREE.Scene(),
  skin = new THREE.MeshBasicMaterial(),
  part = () => hold(scene, new THREE.Mesh(new THREE.BoxGeometry(), skin));

test("a piece of a block that is gone can neither stop the frame nor hide the piece that got its number", () => {
  const old = part(),
    number = old.instance;
  release(old);
  assert.equal(old.bed.visible, false);
  assert.doesNotThrow(() => appear(old, false));
  const next = part();
  assert.equal(next.instance, number);
  appear(old, false);
  release(old);
  assert.equal(next.bed.getVisibleAt(next.instance), true);
  assert.equal(next.bed.visible, true);
  appear(next, false);
  assert.equal(next.bed.visible, false);
  appear(next, true);
  assert.equal(next.bed.visible, true);
  release(next);
});

const drawn = (bed: THREE.BatchedMesh, skinned: THREE.Material) => {
  const lists = bed as unknown as {
    _mergedDrawCount: number;
    _mergedDrawStarts: Int32Array;
    _indirectTexture: THREE.DataTexture;
    _updateDrawParameters: (...with_: unknown[]) => void;
  };
  return {
    lists,
    draw: (eye: THREE.Camera) => {
      lists._updateDrawParameters(eye, bed.geometry, skinned, "merged", lists._indirectTexture);
      return [...(lists._indirectTexture.image.data as Uint32Array).slice(0, lists._mergedDrawCount)];
    },
  };
};

test("what is nowhere to be seen today is sent to neither the picture nor the shadow, and comes back with its day", () => {
  const day = { gone: true },
    paint = Object.assign(new THREE.MeshBasicMaterial(), { userData: { absent: () => day.gone } }),
    { bed, instance } = hold(scene, new THREE.Mesh(new THREE.BoxGeometry(), paint)),
    { draw } = drawn(bed, paint);
  bed.perObjectFrustumCulled = bed.sortObjects = false;
  for (const eye of [new THREE.PerspectiveCamera(), new THREE.OrthographicCamera()]) assert.deepEqual(draw(eye), []);
  day.gone = false;
  assert.deepEqual(draw(new THREE.PerspectiveCamera()), [instance]);
});

test("the picture leaves out what only the shadow needs, the shadow draws everything, and both name the right pieces", () => {
  const paint = new THREE.MeshBasicMaterial(),
    [a, b, c] = [0, 1, 2].map(() => hold(scene, new THREE.Mesh(new THREE.BoxGeometry(), paint))),
    { bed } = a;
  bed.perObjectFrustumCulled = bed.sortObjects = false;
  const { lists, draw } = drawn(bed, paint),
    picture = () => draw(new THREE.PerspectiveCamera()),
    shadow = () => draw(new THREE.OrthographicCamera());
  shades(a, true);
  assert.deepEqual(picture().sort(), [b.instance, c.instance]);
  assert.deepEqual(shadow().sort(), [a.instance, b.instance, c.instance]);
  assert.deepEqual(picture().sort(), [b.instance, c.instance]);
  shadow().forEach((id, k) =>
    assert.equal(
      lists._mergedDrawStarts[k],
      bed.getGeometryRangeAt([a, b, c].find((h) => h.instance === id)!.geometry)!.start *
        bed.geometry.index!.array.BYTES_PER_ELEMENT,
    ),
  );
  shades(a, false);
  assert.equal(picture().length, 3);
  const number = b.instance;
  shades(b, true);
  release(b);
  assert.equal(hold(scene, new THREE.Mesh(new THREE.BoxGeometry(), paint)).instance, number);
  assert.equal(picture().length, 3);
});

test("a full bed grows by what the new piece needs and a fixed reserve, whatever its size", () => {
  const stone = new THREE.MeshBasicMaterial(),
    slab = () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 199, 99), stone),
    held = Array.from({ length: 12 }, () => hold(scene, slab())),
    { bed } = held[0];
  assert.ok(bed.unusedVertexCount <= 12288, `${bed.unusedVertexCount} vertices are empty`);
  assert.ok(bed.unusedIndexCount <= 24576, `${bed.unusedIndexCount} indices are empty`);
  for (const h of held) assert.equal(bed.getGeometryRangeAt(h.geometry)?.vertexCount, 20000);
});
test("room that released pieces leave is used again before a bed grows", () => {
  const sand = new THREE.MeshBasicMaterial(),
    slab = () => hold(scene, new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 99, 99), sand)),
    held = Array.from({ length: 6 }, slab),
    { bed } = held[0],
    size = bed.geometry.attributes.position.count;
  for (const h of held.slice(0, 3)) release(h);
  for (let k = 0; k < 3; k += 1) slab();
  assert.equal(bed.geometry.attributes.position.count, size);
});
