import assert from "node:assert/strict";
import { test } from "node:test";
import { BOARD, MOSSY, OAK, SOIL } from "./kinds.ts";
import { openWater } from "./open.ts";
import { raise } from "./shore.ts";
import { DREAM, heap, type Heap, type Node } from "./sweep.ts";

const LONG = 14,
  nodes = (drop: number): Node[] =>
    Array.from({ length: 8 }, (_, k) => ({ x: k * 2, y: 0, ox: 0, oy: 1, top: 63.75 + drop, level: 63.75, s: k * 2 }));
const added = ["steps", "deck", "reeds"] as const;
const build = (kind: (typeof added)[number], drop: number): Heap => {
  const h = heap();
  raise(h, { kind, sort: 1, ends: 3, nodes: nodes(drop) });
  return h;
};
test("what Solarpunk adds to the canal is timber, mossy stone and earth, never bare slab or metal", () => {
  for (const kind of added) {
    const h = build(kind, 0.8),
      used = new Set(h.look.filter((_, k) => k % 4 === 2));
    for (const k of used) assert.ok([BOARD, MOSSY, OAK, SOIL].includes(k), `${kind} uses ${k}`);
    assert.ok(
      h.tell.every((v, k) => k % 2 === 0 || v === DREAM),
      `${kind} shows in Today`,
    );
  }
});
test("nothing fences the water: above knee height the edge stays open for nine tenths of its length", () => {
  for (const kind of added)
    for (const drop of [0.45, 0.8, 1.5]) {
      const h = build(kind, drop),
        shut = new Set<number>(),
        knee = 63.75 + drop + 0.62;
      for (let k = 0; k < h.index.length; k += 3) {
        const v = [0, 1, 2].map((n) => h.index[k + n]),
          high = Math.max(...v.map((i) => h.at[i * 3 + 1])),
          xs = v.map((i) => h.at[i * 3]);
        if (high > knee) for (let c = Math.floor(Math.min(...xs) * 10); c <= Math.max(...xs) * 10; c += 1) shut.add(c);
      }
      assert.ok(shut.size / (LONG * 10) < 0.1, `${kind} at ${drop}: ${shut.size / (LONG * 10)}`);
    }
});

test("water is open to the boat only in the cold half of the year and when it is not burrowed under", () => {
  assert.equal(openWater(0, 12, 11.5), 12);
  assert.equal(openWater(0, 12, null), 12);
  assert.equal(openWater(0, 12, 13), null);
  assert.equal(openWater(0, null, 11), null);
  assert.equal(openWater(0.5, 12, 11.5), null);
});
