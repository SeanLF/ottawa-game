import assert from "node:assert/strict";
import test from "node:test";
import { bays } from "./roof-details.ts";

test("paired windows repeat on each storey and stop at the wall top", () => {
  const panes: number[][][] = [];
  const row = { first: 3, every: 2, last: 5, wide: 1, from: 1, to: 2.5, storeys: { count: 4, rise: 3 } };
  bays(
    {
      put: (_, points, _normal, _uv, look) => {
        if (look === "curtain") panes.push(points);
      },
    },
    { a: [0, 0, 7], b: [8, 0, 7], n: [0, -1], down: [0, 0] },
    [row],
    { look: "ashlar", detail: false },
  );
  assert.deepEqual(
    panes.map(([p]) => [p[0], p[2]]),
    [
      [2.5, 1],
      [4.5, 1],
      [2.5, 4],
      [4.5, 4],
    ],
  );
});
