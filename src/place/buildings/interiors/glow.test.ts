import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { type Node, NodeFrame } from "three/webgpu";
import { twin } from "../../../base/drawing/material-clone.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { glow, pictureOf } from "./glow.ts";

const plan = {
  outline: [
    [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
  ],
  stories: [{ level: 0, floor: 0 }],
} as unknown as Parameters<typeof glow>[0];

test("a door and its crowd of copies share the glow of the halls on the shared surface", () => {
  for (const order of [
    ["first", "second"],
    ["second", "first"],
  ]) {
    const { dress } = glow(plan),
      first = new THREE.MeshStandardMaterial(),
      both: Record<string, THREE.Material> = { first, second: twin(first) },
      mesh = new THREE.Mesh(new THREE.BufferGeometry());
    for (const which of order) both[which] = dress(both[which], mesh);
    assert.ok(both.first instanceof Surface);
    assert.ok(both.second instanceof Surface);
    assert.equal(both.second, both.first);
    assert.equal(dress(both.first, mesh), both.first);
  }
});
test("paintings that loaded are drawn, also while the first one is still on its way", () => {
  const bare = new THREE.Texture(),
    late = [null, new THREE.Texture(), new THREE.Texture()],
    frame = new NodeFrame(),
    seen = late.map((own) => pictureOf(bare, () => own ?? bare) as unknown as Node & { value: THREE.Texture });
  frame.update();
  for (const node of seen) {
    frame.object = new THREE.Object3D();
    frame.updateNode(node);
  }
  assert.deepEqual(
    seen.map(({ value }) => value),
    [bare, late[1], late[2]],
  );
});
test("leaves and railings on a card keep their cut edge in the halls, walls need none", () => {
  const { dress } = glow(plan),
    mesh = new THREE.Mesh(new THREE.BufferGeometry()),
    card = dress(new THREE.MeshStandardMaterial({ map: new THREE.Texture(), alphaTest: 0.4 }), mesh) as Surface,
    wall = dress(new THREE.MeshStandardMaterial({ map: new THREE.Texture() }), mesh) as Surface;
  assert.ok(card.parts().hole);
  assert.equal(card.alphaTest, 0.4);
  assert.equal(wall.parts().hole, undefined);
});
