import assert from "node:assert/strict";
import { test } from "node:test";
import { ignoresTap, marked } from "./tap-rules.ts";

test("a tap sends him off only when nothing else took it, no photo is composed and no game runs", () => {
  assert.equal(ignoresTap(false, "walk", "none"), false);
  assert.equal(ignoresTap(true, "walk", "none"), true);
  assert.equal(ignoresTap(false, "photo", "none"), true);
  assert.equal(ignoresTap(false, "walk", "golf"), true);
});

test("no marker is drawn at his own feet", () => {
  assert.equal(marked(1), false);
  assert.equal(marked(5), true);
});
