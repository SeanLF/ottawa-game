import assert from "node:assert/strict";
import test from "node:test";
import { grouped, named } from "./window-grouping.ts";

const faces = (n: number): number[] =>
  Array.from({ length: n }, (_, k) => [0, 1, 2, 0, 2, 3].map((c) => c + k * 4)).flat();
const square = (x: number, y: number, size: number): number[] => [
  x,
  y,
  0,
  x + size,
  y,
  0,
  x + size,
  y + size,
  0,
  x,
  y + size,
  0,
];

test("two panes with a glazing bar between them are one window, a window 2 m on is another", () => {
  const out = grouped(
    new Float32Array([...square(0, 1, 0.4), ...square(0.45, 1, 0.4), ...square(3, 1, 0.4)]),
    faces(3),
  );
  assert.equal(out[0], out[4 * 2]);
  assert.notEqual(out[0], out[8 * 2]);
  assert.equal(out[1], 0);
  assert.equal(out[2 * 2 + 1], 1);
});

test("parts without a colour get their name back, also when a coloured part was dropped", () => {
  const names = ["canvas", "stone", "glass_window", "glow", "gold", "gravel", "painted_metal"],
    w = { name: "canvas", white: true };
  assert.deepEqual(named([w, { name: "stone", white: false }, w, w, { name: "gravel", white: false }, w], names), [
    "canvas",
    "stone",
    "glass_window",
    "glow",
    "gravel",
    "painted_metal",
  ]);
});

test("a large pane is one window, though its corners are far apart", () => {
  const out = grouped(new Float32Array(square(0, 1, 2.4)), faces(1));
  assert.equal(new Set([0, 1, 2, 3].map((k) => out[k * 2])).size, 1);
  assert.deepEqual(
    [0, 1, 2, 3].map((k) => out[k * 2 + 1]),
    [0, 0, 1, 1],
  );
});
