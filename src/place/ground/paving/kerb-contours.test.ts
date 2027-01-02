import assert from "node:assert/strict";
import { test } from "node:test";
import { plan } from "../../../base/contracts/paving.ts";
import { type Ground, GUTTER, laid, rounded } from "./kerb-contours.ts";

const ring = [
  [-10, -10],
  [20, -10],
  [20, 20],
  [-10, 20],
];
const area = (at: number[] = []) => {
  let sum = 0;
  for (let k = 0; k < at.length; k += 6)
    sum += ((at[k + 2] - at[k]) * (at[k + 5] - at[k + 1]) - (at[k + 4] - at[k]) * (at[k + 3] - at[k + 1])) / 2;
  return sum;
};
const street: Ground = (x) => [3 - x, Math.min(x - 3, 5 - x), 1];

test("each surface gets its pattern, cut at the kerb and facing up", () => {
  const made = laid(
    plan.parse({
      districts: { all: ring },
      rows: [
        { district: "all", surface: "road", pattern: "fans" },
        { district: "all", surface: "gutter", pattern: "cobbles" },
        { district: "all", surface: "walk", pattern: "calcada" },
        { district: "all", surface: "square", pattern: "flags" },
      ],
    }),
    0,
    0,
    8,
    street,
  );
  for (const [pattern, wide] of [
    ["fans", 3 - GUTTER],
    ["cobbles", GUTTER],
    ["calcada", 2],
    ["flags", 3],
  ] as const)
    assert.ok(Math.abs(area(made.get(pattern)) - wide * 8) < 1e-6, `${pattern} ${area(made.get(pattern))}`);
});
test("without a gutter row the road runs to the kerb, and nothing lies outside its district", () => {
  const made = laid(
    plan.parse({
      districts: {
        all: ring,
        far: [
          [90, 90],
          [91, 90],
          [91, 91],
        ],
      },
      rows: [
        { district: "all", surface: "road", pattern: "fans" },
        { district: "far", surface: "walk", pattern: "flags" },
      ],
    }),
    0,
    0,
    8,
    street,
  );
  assert.deepEqual([...made.keys()], ["fans"]);
  assert.ok(Math.abs(area(made.get("fans")) - 24) < 1e-6);
});
test("a verge is paved only where a city says so", () => {
  const grass: Ground = (x) => [3 - x, Math.min(x - 3, 5 - x), 6.5 - x],
    rows = [{ district: "all", surface: "square", pattern: "flags" }],
    made = (more: object[]) => laid(plan.parse({ districts: { all: ring }, rows: [...rows, ...more] }), 0, 0, 8, grass);
  assert.deepEqual([...made([]).keys()], ["flags"]);
  const both = made([{ district: "all", surface: "verge", pattern: "calcada" }]);
  assert.ok(Math.abs(area(both.get("flags")) - 1.5 * 8) < 1e-6);
  assert.ok(Math.abs(area(both.get("calcada")) - 1.5 * 8) < 1e-6);
});
test("where two patterns meet, a straight strip of the edge pattern lies between them, without holes or overlap", () => {
  const road: Ground = () => [5, -5, 5],
    half = [
      [-20, -20],
      [3.3, -20],
      [3.3, 28],
      [-20, 28],
    ],
    rows = [
      { district: "half", surface: "road", pattern: "fans" },
      { district: "all", surface: "road", pattern: "herringbone" },
    ],
    made = laid(
      plan.parse({ districts: { all: ring, half }, rows, edge: { pattern: "flags", wide: 0.3 } }),
      0,
      0,
      8,
      road,
    );
  for (const [pattern, wide] of [
    ["fans", 3],
    ["flags", 0.3],
    ["herringbone", 4.7],
  ] as const)
    assert.ok(Math.abs(area(made.get(pattern)) - wide * 8) < 1e-6, `${pattern} ${area(made.get(pattern))}`);
  const same = laid(
    plan.parse({
      districts: { all: ring, half },
      rows: rows.map((r) => ({ ...r, pattern: "fans" })),
      edge: { pattern: "flags", wide: 0.3 },
    }),
    0,
    0,
    8,
    road,
  );
  assert.deepEqual([...same.keys()], ["fans"]);
});
test("rounding keeps a straight edge where it is and takes the teeth off a stepped one", () => {
  const stepped = (x: number, y: number) => y - Math.floor(x);
  assert.ok(Math.abs(rounded((x) => x - 3, 3, 7)) < 1e-9);
  const off = (far: (x: number, y: number) => number) =>
    Math.max(...[0.05, 0.5, 0.95].map((x) => Math.abs(far(x, x - 0.5))));
  assert.ok(off((x, y) => rounded(stepped, x, y)) < off(stepped));
});
