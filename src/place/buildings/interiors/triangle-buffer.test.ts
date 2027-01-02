import assert from "node:assert/strict";
import { test } from "node:test";
import { Mason } from "./geometry-builder.ts";
import { atOnce } from "./run-generator.ts";

test("a shape that is made in pieces is the same as one that is made at once", () => {
  const m = new Mason();
  for (let k = 0; k < 5000; k += 1) m.box([k, 0, k + 0.7, Math.sin(k)], 0, 1 + (k % 3), 0.2, [0.1, 0.2, 0.3]);
  m.sheet(
    Array.from({ length: 40 }, (_, j) =>
      Array.from({ length: 30 }, (_, k): [number, number, number] => [k, j, Math.sin(k * 0.3) * Math.cos(j * 0.2)]),
    ),
    [1, 1, 1],
  );
  const once = m.geometry(),
    pieces = atOnce(m.shape());
  assert.deepEqual(pieces.index?.array, once.index?.array);
  for (const name of ["position", "uv", "color", "normal"])
    assert.deepEqual(pieces.getAttribute(name).array, once.getAttribute(name).array, name);
});
