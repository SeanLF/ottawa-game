import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { low } from "../design/compose.ts";
import { gaze, paint, SINK, store, sunset, trace } from "./shaders.ts";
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
  const rows = Float32Array.from([
      -128 + 64.5,
      256 + 64.5,
      60,
      10,
      4,
      0,
      6,
      0,
      -128 + 20.5,
      256 + 20.5,
      60,
      8,
      3,
      0,
      7.5,
      0,
    ]),
    out = tallOf(tops, -128, 256, { rows, count: 2 }),
    cell = (x: number, y: number) => [...out.subarray((y * 128 + x) * 4, (y * 128 + x) * 4 + 4)];
  const [roof, crown, today, dream] = cell(64, 64);
  assert.deepEqual([roof, crown, dream], [0, 10, 0]);
  assert.ok(today > 150);
  assert.deepEqual(cell(66, 64), [12, 0, 0, 0]);
  assert.ok(cell(20, 20)[3] > 150 && cell(20, 20)[2] === 0);
});
test("a crown over the block's edge does not wrap to the other side", () => {
  const out = tallOf(new Uint8Array(128 * 128), 0, 0, {
    rows: Float32Array.from([127, 64, 60, 10, 5, 0, 6, 0]),
    count: 1,
  });
  assert.equal(out[(64 * 128 + 1) * 4 + 1], 0);
  assert.equal(out[(65 * 128 + 1) * 4 + 1], 0);
});
test("ground between four corners is their middle", () => {
  assert.deepEqual([...landOf(Float32Array.from([60, 62, 64, 60, 62, 64, 60, 62, 64]), 3)], [61, 63, 61, 63]);
});
test("a wall colours the cells on both its sides by its kind, or by its own paint, and nothing far away", () => {
  const at = [10, 60, -20, 30, 60, -20, 30, 60, -20, 10, 60, -20],
    cell = (who: number[], x: number, y: number) =>
      [
        ...paintOf(0, 0, { at, who }, null).subarray(
          (Math.floor(y / 2) * 64 + Math.floor(x / 2)) * 4,
          (Math.floor(y / 2) * 64 + Math.floor(x / 2)) * 4 + 3,
        ),
      ].map((v) => Math.round(v * 100) / 100),
    glass = [42.5, 0.2, 0, 7],
    red = [42.5, 0.2, 0, -1 - 255 * 65536];
  assert.deepEqual(cell(glass, 20, 21), [0.13, 0.17, 0.18]);
  assert.deepEqual(cell(glass, 20, 19), [0.13, 0.17, 0.18]);
  assert.deepEqual(cell(red, 20, 21), [1, 0, 0]);
  assert.deepEqual(cell(glass, 20, 40), cell(red, 20, 40));
});
test("solarpunk roofs are as low for the light as for the houses", () => {
  for (const h of [0, 8, 13.2, 20, 90])
    assert.ok(Math.abs((h < SINK.from ? h : SINK.from + (h - SINK.from) * SINK.keep) - low(h)) < 1e-9);
});
test("the light passes use no shader text from another area, so a change there cannot stop them", () => {
  for (const [name, text] of Object.entries({ paint, sunset, trace: trace(64), gaze, store }))
    assert.doesNotMatch(text, /\bvarying\b|\bv[A-Z]\w+|today\(|undefined|NaN/, name);
  assert.doesNotMatch(readFileSync(new URL("./shaders.ts", import.meta.url), "utf8"), /^import/m);
});
