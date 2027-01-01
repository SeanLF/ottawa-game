import assert from "node:assert/strict";
import { test } from "node:test";
import { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import { unseen } from "./marks.ts";
import { thinAt, thinnedFor, thinner } from "./thin.ts";

await MeshoptSimplifier.ready;
const still = new THREE.Matrix4(),
  wall = (relief: number, paint = (_: number): number => 0.5): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(10, 10, 40, 40),
      { position } = g.attributes,
      colour = new Float32Array(position.count * 3);
    for (let k = 0; k < position.count; k += 1) {
      position.setZ(k, k % 2 ? relief : 0);
      colour.fill(paint(position.getX(k)), k * 3, k * 3 + 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colour, 3)).deleteAttribute("normal");
    g.computeBoundingSphere();
    return g;
  };

test("relief finer than a drawn line goes with distance, and every step shares the corners of the whole", () => {
  const whole = wall(0.2),
    thin = thinner(MeshoptSimplifier, whole, still);
  assert.ok(thin.length > 0);
  for (const { geometry } of thin) assert.equal(geometry.attributes.position, whole.attributes.position);
  assert.ok(thin.at(-1)!.geometry.index!.count < whole.index!.count / 4);
  assert.equal(thinAt({ whole, thin }, unseen(0.1), 1), whole);
  assert.equal(thinAt({ whole, thin }, unseen(1), 1), thin.at(-1)!.geometry);
});
test("a band of another colour in a flat wall stays where it is", () => {
  const whole = wall(0, (x) => (Math.abs(x) < 1 ? 1 : 0)),
    [{ geometry }] = thinner(MeshoptSimplifier, whole, still),
    { color, position } = whole.attributes,
    lit = [...geometry.index!.array].filter((k) => color.getX(k) === 1).map((k) => Math.abs(position.getX(k)));
  assert.ok(lit.length > 0);
  assert.ok(Math.max(...lit) < 1);
});
test("the far end of one building is thin while its near end is whole", () => {
  const thing = new THREE.Group(),
    [near, far] = [0, 400].map((x) => {
      const whole = wall(0.2),
        piece = new THREE.Mesh(whole);
      piece.userData.thin = { whole, thin: thinner(MeshoptSimplifier, whole, still) };
      piece.position.x = x;
      thing.add(piece);
      return { piece, whole };
    });
  thing.updateMatrixWorld(true);
  thinnedFor(thing, { x: 0, y: 0, z: 0 }, 368);
  assert.equal(near.piece.geometry, near.whole);
  assert.notEqual(far.piece.geometry, far.whole);
  thinnedFor(thing, { x: 400, y: 0, z: 0 }, 368);
  assert.equal(far.piece.geometry, far.whole);
});
