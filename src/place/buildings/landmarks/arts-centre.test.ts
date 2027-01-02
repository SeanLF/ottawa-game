import assert from "node:assert/strict";
import test from "node:test";
import data from "./arts-centre.json" with { type: "json" };
import { arts, BLOCKS, bays, onEntry, slotted } from "./arts-centre.ts";
import { wallsOf } from "./footprint-shapes.ts";
import { sheet } from "./mesh-sheet.ts";

const drawn = (detail: boolean) => {
  const s = sheet(250, 280);
  arts(s, 250, 280, detail);
  return Object.values(s.heap).reduce((n, h) => n + h.index.length / 3, 0);
};

test("the centre fits its triangle budget, near and far", () => {
  assert.ok(drawn(true) < 60000, `${drawn(true)}`);
  assert.ok(drawn(false) < 6000, `${drawn(false)}`);
});

test("every outer wall reaches the ground or the roof under it, so nothing is seen under a slab", () => {
  BLOCKS.forEach((b, k) => {
    for (const w of wallsOf(BLOCKS, k, data.foot))
      for (const z of w.down)
        assert.ok(z === data.foot || BLOCKS.some((o) => o !== b && Math.abs(o.top - z) < 0.05), `${k} ${z}`);
  });
});

test("the entrance lies on a wall of the glass front", () => {
  const found = BLOCKS.flatMap((b, k) => (b.glazed === "front" ? wallsOf(BLOCKS, k, data.foot) : [])).filter(onEntry);
  assert.equal(found.length, 1);
});

test("a wall has whole bays, and a slot window in one of four", () => {
  assert.equal(bays(0.5, 1.6), 1);
  assert.equal(bays(16, 1.6), 10);
  assert.deepEqual(
    [...Array(8).keys()].filter((k) => slotted(k, 8, 4)),
    [2, 6],
  );
});
