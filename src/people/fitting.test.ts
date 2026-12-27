import assert from "node:assert/strict";
import { test } from "node:test";
import { bent, fitted } from "./fitting.mjs";
import { SHAPES } from "./ict.mjs";

const any = (n: number, seed: number): number[] =>
  Array.from({ length: n }, (_, k) => {
    const v = Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  });
const CORNERS = 200,
  at = any(CORNERS * 3, 1).map((v) => v * 10),
  heads = Array.from({ length: SHAPES }, (_, k) => any(CORNERS * 3, k + 2)),
  all = Array.from({ length: CORNERS }, (_, k) => k),
  apart = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
test("a head made of the shapes is found again, wherever it stands and however big it is", () => {
  const shaped = (k: number): number[] =>
      [0, 1, 2].map((d) => at[k * 3 + d] + 0.6 * heads[3][k * 3 + d] - 0.4 * heads[8][k * 3 + d]),
    there = (k: number): number[] => {
      const [x, y, z] = shaped(k),
        a = 0.2;
      return [
        1.1 * (x * Math.cos(a) + z * Math.sin(a)) + 3,
        1.1 * y + 150,
        1.1 * (z * Math.cos(a) - x * Math.sin(a)) - 2,
      ];
    };
  const fit = fitted(
    { at, heads },
    all.map((k) => ({ k, p: there(k), w: 1 })),
    0.001,
  );
  assert.ok(Math.abs(fit.size - 1.1) < 0.01);
  for (const k of all) assert.ok(apart(fit.corner(k), there(k)) < 0.05);
});
test("a net that is pulled at its ends goes there, and evenly between", () => {
  const n = 11,
    row = Array.from({ length: n }, (_, k) => [k, 0, 0]).flat(),
    near = Array.from({ length: n }, (_, k) => [k - 1, k + 1].filter((q) => q >= 0 && q < n));
  const to = bent(
    row,
    near,
    [
      { k: 0, p: [0, 1, 0], w: 100 },
      { k: n - 1, p: [n - 1, 3, 0], w: 100 },
    ],
    1,
  );
  assert.ok(Math.abs(to[1] - 1) < 0.05 && Math.abs(to[(n - 1) * 3 + 1] - 3) < 0.05);
  for (let k = 1; k < n; k += 1) assert.ok(to[k * 3 + 1] > to[k * 3 - 2]);
});
