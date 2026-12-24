import assert from "node:assert/strict";
import { test } from "node:test";
import { inMonth, monthsOf, pick, standing } from "./pieces.ts";
import type { Kind } from "./stock.ts";

const chair: Kind = { name: "chair", city: 1, see: 100, near: 20, months: [5, 9], looks: [{ share: 3, parts: [["cafe_chair", 1, 0]] }, { parts: [["cafe_chair", 1, 0], ["cafe_table", 0, 2]] }], tints: ["#ff0000", "#00ff00"], solid: [[0, 0, 0.3], [0, 1, 0.3]] };
const seeds = Array.from({ length: 400 }, (_, k) => k * 23);
test("things that stand from November to March stand in January and not in July", () => {
  const winter = monthsOf([11, 3]);
  assert.deepEqual([1, 2, 3, 4, 7, 10, 11, 12].filter((m) => inMonth(winter, m)), [1, 2, 3, 11, 12]);
});
test("a look with three shares of four is picked three times out of four", () => {
  const first = Array.from({ length: 1000 }, (_, k) => pick(chair.looks, k / 1000)).filter((l) => l === chair.looks[0]).length;
  assert.equal(first, 750);
});
test("the side of a thing lies to the left of where it faces", () => {
  const [{ stands }] = [standing([chair], [[0, 10, 20, 0, 5]])];
  assert.deepEqual(stands.map((s) => [s.x, s.y]), [[10, 20], [10, 21]]);
});
test("the same number gives the same thing, and different numbers give both looks and both colours", () => {
  const rows = seeds.map((s) => [0, 0, 0, 0, s] as [number, number, number, number, number]), one = standing([chair], rows).parts;
  assert.deepEqual(standing([chair], rows).parts, one);
  assert.equal(new Set(one.map((p) => p.shape)).size, 2);
  assert.equal(new Set(one.map((p) => p.tone.slice(0, 3).join())).size, 2);
});
