import assert from "node:assert/strict";
import { test } from "node:test";
import { type Apron, ramps } from "./bridge-ramps.ts";

const up = ({ at, index }: ReturnType<typeof ramps>) =>
  Array.from({ length: index.length / 3 }, (_, k) => {
    const [a, b, c] = [0, 1, 2].map((q) => at.slice(index[k * 3 + q] * 4, index[k * 3 + q] * 4 + 2));
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  });
const row: Apron = [30, 0, 9, 99, 31.6, 0, 8.8, 30, 1, 9, 99, 31.6, 1, 8.8],
  back: Apron = [30, 1, 9, 99, 31.6, 1, 8.8, 30, 0, 9, 99, 31.6, 0, 8.8];

test("a ramp is seen from above, whichever way round the deck's edge runs", () => {
  for (const r of [row, back]) assert.ok(up(ramps([r])).every((v) => v > 0));
});
test("a ramp starts at the deck's own height and carries its paving down", () => {
  const { at } = ramps([row]);
  assert.deepEqual(
    [at.slice(0, 4), at.slice(12, 16)],
    [
      [30, 0, 9, 99],
      [30, 1, 9, 99],
    ],
  );
});
