import assert from "node:assert/strict";
import { test } from "node:test";
import { glide, heads, type Icy, slips } from "./glide.ts";

const flat: Icy = { way: 0, steep: 0, rough: 0.04, mid: 0 },
  steep: Icy = { ...flat, steep: 0.36 };
test("he can walk on flat ice, and slides as soon as it is steep", () => {
  assert.equal(slips(flat, 0), false);
  assert.equal(slips(steep, 0), true);
  assert.equal(slips(flat, 3), true);
});
test("a slope makes him faster, rough ice stops him, and then he stays there", () => {
  let v = 0;
  for (let t = 0; t < 2; t += 1 / 60) v = glide(v, steep, 1 / 60);
  assert.ok(v > 5 && v < 9, String(v));
  const rough = { ...flat, rough: 0.4 };
  for (let t = 0; t < 4; t += 1 / 60) v = glide(v, rough, 1 / 60);
  assert.equal(v, 0);
  assert.equal(glide(0, rough, 1 / 60), 0);
});
test("off the middle he is led back to it, and he can lean both ways", () => {
  assert.ok(heads({ ...flat, mid: 0.8 }, 0) < 0 && heads({ ...flat, mid: -0.8 }, 0) > 0);
  assert.ok(heads(flat, 1) < 0 && heads(flat, -1) > 0);
});
