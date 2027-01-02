import assert from "node:assert/strict";
import { test } from "node:test";
import { area, distanceToSegments, insidePolygon, stripAroundSegment } from "./polygon-math.ts";

test("polygon area keeps its sign and follows edge order", () => {
  assert.equal(
    area([
      [0, 0],
      [2, 0],
      [2, 3],
      [0, 3],
    ]),
    6,
  );
  assert.equal(
    area([
      [0, 0],
      [0, 3],
      [2, 3],
      [2, 0],
    ]),
    -6,
  );
});

test("a point inside the polygon is found, and one outside is not", () => {
  const square = [
    [0, 0],
    [2, 0],
    [2, 2],
    [0, 2],
  ] as const;
  assert.equal(insidePolygon(square, 1, 1), true);
  assert.equal(insidePolygon(square, 3, 1), false);
});

test("distance to segments uses the nearest edge and clamps its ends", () => {
  assert.equal(distanceToSegments([[0, 0, 4, 0]], 2, 3), 3);
  assert.equal(
    distanceToSegments(
      [
        [0, 0, 4, 0],
        [4, 0, 4, 4],
      ],
      5,
      0,
    ),
    1,
  );
  assert.equal(distanceToSegments([[0, 0, 4, 0]], -3, 4), 5);
});

test("a segment strip keeps the same side on both ends", () => {
  assert.deepEqual(stripAroundSegment([0, 0], [4, 0], 1), [
    [0, -1],
    [4, -1],
    [4, 1],
    [0, 1],
  ]);
});
