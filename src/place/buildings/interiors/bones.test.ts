import assert from "node:assert/strict";
import { test } from "node:test";
import table from "./bones.json" with { type: "json" };
import { ANIMALS, curve, evenly, skeleton, skin } from "./bones.ts";
import { Mason } from "./geometry-builder.ts";

const modes = table.modes as Record<string, string>;
for (const [id, animal] of Object.entries(ANIMALS))
  test(`the skeleton of ${id} is whole, light and stands on the ground`, () => {
    const m = new Mason();
    skeleton(m, animal, ([along, up, aside]) => [along, aside, up]);
    assert.ok(m.at.every(Number.isFinite), "a point is not a number");
    assert.ok(m.index.length / 3 > 2000 && m.index.length / 3 < 12000, `${m.index.length / 3} triangles`);
    if (modes[id] !== "stand") return;
    let low = Infinity;
    for (let k = 1; k < m.at.length; k += 3) low = Math.min(low, m.at[k]);
    assert.ok(low > -0.12 && low < 0.12, `its lowest bone is at ${low.toFixed(2)} m`);
  });
test("a curve goes through its first and its last point, and evenly spaced points lie at equal steps", () => {
  const line = curve([
      [0, 1],
      [2, 2],
      [5, 1],
    ]),
    even = evenly(line, 9),
    steps = even.slice(1).map((p, k) => Math.hypot(...p.map((v, q) => v - even[k][q])));
  assert.deepEqual([line[0][0], line[line.length - 1][0]], [0, 5]);
  assert.ok(Math.max(...steps) - Math.min(...steps) < 0.05, steps.map((v) => v.toFixed(2)).join());
});
test("a flat bone keeps its holes open", () => {
  const { points, faces } = skin(
    [
      [0, 0],
      [4, 0],
      [4, 3],
      [0, 3],
    ],
    [
      [
        [1, 1],
        [2, 1],
        [2, 2],
        [1, 2],
      ],
    ],
    0.5,
  );
  const area = faces.reduce(
    (s, [a, b, c]) =>
      s +
      Math.abs(
        (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) -
          (points[c][0] - points[a][0]) * (points[b][1] - points[a][1]),
      ) /
        2,
    0,
  );
  assert.ok(Math.abs(area - 11) < 0.3, `${area} of 11`);
});
