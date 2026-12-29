import assert from "node:assert/strict";
import test from "node:test";
import { levelled } from "./scan.ts";

test("parts tagged too high become the highest scan above the ground plus one, and their eaves stay", () => {
  const parts = [
    { height: 55, rise: 23, measured: [33.5, 38.5, 45.5] },
    { height: 55, rise: 14, measured: [45.2, 46.3, 48.1] },
    { height: 55, rise: 23, measured: [38.7, 46.5, 49.0] },
    { height: 55, rise: 23, measured: [43.1, 45.1, 48.2] },
  ];
  const out = levelled(parts);
  assert.deepEqual(
    out.map((p) => [p.height, p.rise]),
    [
      [50, 18],
      [50, 9],
      [50, 18],
      [50, 18],
    ],
  );
  out.forEach((p, k) => assert.equal((p.height ?? 0) - (p.rise ?? 0), parts[k].height - parts[k].rise));
  assert.equal(parts[0].height, 55);
});

test("levelling never raises a part and never shrinks a rise below one", () => {
  const out = levelled([
    { height: 41, rise: 9, measured: [34, 38, 44.7] },
    { height: 50, rise: 2, measured: [38, 39, 40] },
    { height: 30, rise: 5, measured: [28, 29, 31] },
  ]);
  assert.deepEqual(
    out.map((p) => [p.height, p.rise]),
    [
      [41, 9],
      [41, 1],
      [30, 5],
    ],
  );
});

test("different tagged heights are levelled as separate groups", () => {
  const out = levelled([
    { height: 55, rise: 23, measured: [40, 41, 42] },
    { height: 44, rise: 12, measured: [30, 31, 43] },
  ]);
  assert.deepEqual(
    out.map((p) => [p.height, p.rise]),
    [
      [43, 11],
      [44, 12],
    ],
  );
});
