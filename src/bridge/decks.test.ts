import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import type { Deck } from "./decks.ts";
import { footing } from "../people/footing.ts";

test("every bridge edge knows the ground below it, or its pillars vanish", {
  skip: process.env.CITY ? false : "needs the city server (CITY=http://127.0.0.1:8318)",
}, async () => {
  const { decks } = (await (await fetch(`${process.env.CITY}/bridges`)).json()) as { decks: { rings: number[][][] }[] };
  assert.ok(decks.length > 100);
  for (const d of decks)
    for (const r of d.rings)
      for (const p of r) assert.ok(p.length === 4 && p.every(Number.isFinite), JSON.stringify(p));
});
test("a small bridge goes from five meshes to three, keeping the deck, masonry and steel", async () => {
  const scene = new THREE.Group(),
    ring: [number, number, number, number][] = [
      [0, 0, 10, 4],
      [20, 0, 10, 4],
      [20, 4, 10, 4],
      [0, 4, 10, 4],
      [0, 0, 10, 4],
    ],
    d: Deck = {
      name: "test",
      dry: 0,
      rings: [ring],
      v: [0, 0, 10, 4, 20, 0, 10, 4, 20, 4, 10, 4, 0, 4, 10, 4],
      t: [0, 1, 2, 0, 2, 3],
      grid: { x: 0, y: 0, n: 2, z: [10, 10, 10, 10] },
      roads: [],
      truss: [[0, 0, 20, 4, 4, 10]],
      aprons: [[0, 0, 10, 4, 0, -3, 10, 4, -3, 10, 4, 4, 0, 10]],
    };
  globalThis.location = { search: "" } as Location;
  (globalThis as unknown as { addEventListener: () => void }).addEventListener = () => {};
  const { deck } = await import("./decks.ts");
  deck(scene, d);
  const group = scene.children[0],
    meshes = group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  assert.equal(group.children.length, 3);
  assert.equal(meshes.filter((m) => m instanceof THREE.InstancedMesh).length, 1);
  assert.equal(meshes.filter((m) => !(m instanceof THREE.InstancedMesh) && "along" in m.geometry.attributes).length, 1);
  assert.equal(meshes.filter((m) => !(m instanceof THREE.InstancedMesh) && "look" in m.geometry.attributes).length, 1);
});
test("who stands where a deck meets the street is carried by the deck, who walks under a bridge is not", () => {
  assert.equal(footing(58.3, 58.4), 58.4);
  assert.equal(footing(57.2, 58.4), 58.4);
  assert.equal(footing(52, 58.4), 52);
  assert.equal(footing(60, null), 60);
  assert.equal(footing(null, 58.4), 58.4);
});
