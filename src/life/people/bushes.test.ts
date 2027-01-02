import assert from "node:assert/strict";
import { test } from "node:test";
import { bushes, sorted } from "./bushes.ts";

test("whoever could touch a bush finds it from every side, also across the edge of a cell", () => {
  const bush = { x: 3.9, y: 0.1, r: 0.8 },
    cells = sorted([bush]);
  for (let a = 0; a < 6.28; a += 0.2) {
    const x = bush.x + Math.cos(a) * 1.5,
      y = bush.y + Math.sin(a) * 1.5;
    assert.deepEqual(cells.get(`${Math.floor(x / 4)},${Math.floor(y / 4)}`), [bush], `${a}`);
  }
});
test("a block without a bed has no bushes, and the list follows the look of the town", () => {
  let dream = false;
  const plot = { rows: new Float32Array([1, 1, 60, 1.5, 1.6, 0, 16 + 2.2, 0]), count: 1 },
    at = bushes(
      (x) => (x > 100 ? {} : { plot }),
      () => dream,
    );
  assert.equal(at(200, 1).length, 0);
  assert.equal(at(1, 1).length, 0);
  dream = true;
  assert.equal(at(1, 1).length, 1);
});
