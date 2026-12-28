import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { twin } from "../draw/twin.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { glow } from "./glow.ts";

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
