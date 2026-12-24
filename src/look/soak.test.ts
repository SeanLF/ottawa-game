import assert from "node:assert/strict";
import { test } from "node:test";
import { landOf, paintOf, slotOf, SLOTS, tallOf } from "./soak.ts";

test("two blocks share a slot only when a whole volume apart", () => {
  for (const i of [-17, -1, 0, 5, 16]) {
    const [a] = slotOf(i, 0);
    assert.ok(a >= 0 && a < SLOTS);
    assert.deepEqual(slotOf(i + SLOTS, 0), slotOf(i, 0));
    for (let d = 1; d < SLOTS; d += 1) assert.notDeepEqual(slotOf(i + d, 0), slotOf(i, 0));
  }
});
test("a crown shades open ground, never a roof, and keeps dream trees apart from real ones", () => {
  const tops = new Uint8Array(128 * 128);
  tops[64 * 128 + 66] = 12;
  const rows = Float32Array.from([-128 + 64.5, 256 + 64.5, 60, 10, 4, 0, 6, 0, -128 + 20.5, 256 + 20.5, 60, 8, 3, 0, 7.5, 0]), out = tallOf(tops, -128, 256, { rows, count: 2 }), cell = (x: number, y: number) => [...out.subarray((y * 128 + x) * 4, (y * 128 + x) * 4 + 4)];
  const [roof, crown, today, dream] = cell(64, 64);
  assert.deepEqual([roof, crown, dream], [0, 10, 0]);
  assert.ok(today > 150);
  assert.deepEqual(cell(66, 64), [12, 0, 0, 0]);
  assert.ok(cell(20, 20)[3] > 150 && cell(20, 20)[2] === 0);
});
test("a crown over the block's edge does not wrap to the other side", () => {
  const out = tallOf(new Uint8Array(128 * 128), 0, 0, { rows: Float32Array.from([127, 64, 60, 10, 5, 0, 6, 0]), count: 1 });
  assert.equal(out[(64 * 128 + 1) * 4 + 1], 0);
  assert.equal(out[(65 * 128 + 1) * 4 + 1], 0);
});
test("ground between four corners is their middle", () => {
  assert.deepEqual([...landOf(Float32Array.from([60, 62, 64, 60, 62, 64, 60, 62, 64]), 3)], [61, 63, 61, 63]);
});
test("a wall paints the cells on both its sides and nothing far away", () => {
  const out = paintOf(0, 0, { at: [10, 60, -20, 30, 60, -20, 30, 60, -20, 10, 60, -20], how: [0, 20, 9, 0], who: [42.5, 0.3, 0, 7] }, null), kind = (x: number, y: number) => out[(Math.floor(y / 2) * 64 + Math.floor(x / 2)) * 4 + 1];
  assert.ok(Math.abs(kind(20, 21) - 3) < 1e-5 && Math.abs(kind(20, 19) - 3) < 1e-5);
  assert.equal(kind(20, 40), -1);
});
