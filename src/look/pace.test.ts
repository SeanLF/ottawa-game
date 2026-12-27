import assert from "node:assert/strict";
import { test } from "node:test";
import { ROWS, rowsFor, shareOf } from "./pace.ts";

const calm = { dt: 16.7, turn: 0, speed: 1.4, bare: false, far: 60 };

test("tracing rests while he turns, and while he runs except for untraced blocks close by", () => {
  assert.equal(rowsFor(calm), ROWS.calm);
  assert.equal(rowsFor({ ...calm, turn: 2, bare: true }), 0);
  assert.equal(rowsFor({ ...calm, speed: 9 }), 0);
  assert.equal(rowsFor({ ...calm, speed: 9, bare: true, far: 700 }), 0);
  assert.ok(rowsFor({ ...calm, speed: 9, bare: true }) > 0);
  assert.ok(rowsFor({ ...calm, dt: 25 }) < ROWS.calm);
});
test("a block goes from its old light to the new one in even steps", () => {
  let now = 2;
  const seen = Array.from({ length: 4 }, (_, k) => (now += (10 - now) * shareOf(k, 4)));
  assert.deepEqual(
    seen.map((v) => Math.round(v * 1e6) / 1e6),
    [4, 6, 8, 10],
  );
});
