import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { footing } from "../../../life/people/footing.ts";
import type { Deck } from "./bridge-decks.ts";

test("every bridge edge knows the ground below it, or its pillars vanish", {
  skip: process.env.CITY ? false : "needs the city server (CITY=http://127.0.0.1:8318)",
}, async () => {
  const { decks } = (await (await fetch(`${process.env.CITY}/bridges`)).json()) as { decks: { rings: number[][][] }[] };
  assert.ok(decks.length > 100);
  for (const d of decks)
    for (const r of d.rings)
      for (const p of r) assert.ok(p.length === 4 && p.every(Number.isFinite), JSON.stringify(p));
});
test("who stands where a deck meets the street is carried by the deck, who walks under a bridge is not", () => {
  assert.equal(footing(58.3, 58.4), 58.4);
  assert.equal(footing(57.2, 58.4), 58.4);
  assert.equal(footing(52, 58.4), 52);
  assert.equal(footing(60, null), 60);
  assert.equal(footing(null, 58.4), 58.4);
});

test("two bridges share one batch per material, no loose mesh of it, and hiding one hides only its part", async () => {
  Object.assign(globalThis, {
    location: { search: "" },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    document: { createElement: () => ({}) },
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  const { deck } = await import("./bridge-decks.ts"),
    { appear, gather } = await import("../../../base/drawing/batch.ts"),
    KEYS = new Set(["masonry", "deck", "line"]),
    scene = new THREE.Scene(),
    all = new THREE.Group(),
    make = (x: number, name: string): Deck => ({
      name,
      dry: 1,
      rings: [
        [
          [x, 0, 3, 0],
          [x + 40, 0, 3, 0],
          [x + 40, 10, 3, 0],
          [x, 10, 3, 0],
          [x, 0, 3, 0],
        ],
      ],
      v: [x, 0, 3, 0, x + 40, 0, 3, 0, x + 40, 10, 3, 0, x, 10, 3, 0],
      t: [0, 1, 2, 0, 2, 3],
      grid: { x, y: 0, n: 2, z: [0, 0, 0, 0] },
      roads: [
        {
          line: [
            [x, 5, 3],
            [x + 40, 5, 3],
          ],
          wide: 8,
          lanes: 2,
          way: "street",
        },
      ],
      truss: [],
      piers: [],
    }),
    held = [make(0, "a"), make(60, "b")].map((d) => {
      deck(all, d);
      const g = all.children[all.children.length - 1],
        mine = gather(scene, g, KEYS);
      if (g.children.length) scene.add(g);
      return mine;
    }),
    beds = scene.children.filter((o) => o instanceof THREE.BatchedMesh),
    loose = (name: string) => {
      let n = 0;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh && !(o instanceof THREE.BatchedMesh) && o.material.name === name) n += 1;
      });
      return n;
    };
  for (const name of KEYS) {
    assert.equal(beds.filter((b) => (b as THREE.BatchedMesh).material.name === name).length, 1, name);
    assert.equal(loose(name), 0, name);
    assert.ok(
      held.flat().some((h) => h.bed.material.name === name),
      name,
    );
  }
  for (const h of held[0]) appear(h, false);
  for (const h of held[0]) assert.equal(h.bed.getVisibleAt(h.instance), false);
  for (const h of held[1]) assert.equal(h.bed.getVisibleAt(h.instance), true);
});
