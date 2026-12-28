import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { twin } from "../draw/twin.ts";
import { Surface } from "../draw/blocks/surface.ts";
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
test("a painting whose picture comes later is drawn with that picture", () => {
  const bare = new THREE.Texture(),
    late = new THREE.Texture();
  let now: THREE.Texture | null = bare;
  const seen = pictureOf(bare, () => now) as unknown as { value: THREE.Texture; update: (frame: null) => void };
  now = late;
  seen.update(null);
  assert.equal(seen.value, late);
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
