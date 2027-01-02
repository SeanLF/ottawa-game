import assert from "node:assert/strict";
import { test } from "node:test";
import { promised } from "./menu-actions.ts";

const page = { stops: 9, scrolls: true, opens: true };
test("the achievements say both sticks: one chooses, the other scrolls", () => {
  assert.deepEqual(promised("tiles", page), ["choose", "open", "scroll"]);
});
test("a page with nothing to choose does not promise that the stick chooses", () => {
  assert.deepEqual(promised("tiles", { stops: 0, scrolls: false, opens: false }), []);
  assert.deepEqual(promised("tiles", { stops: 1, scrolls: true, opens: false }), ["scroll"]);
});
test("a page that fits the screen does not promise to scroll", () => {
  assert.deepEqual(promised("scroll", { ...page, scrolls: false }), []);
});
test("the settings are steered by rows", () => {
  assert.deepEqual(promised("rows", { ...page, scrolls: false }), ["steer", "change", "open"]);
});
