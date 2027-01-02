import assert from "node:assert/strict";
import { test } from "node:test";
import { Marked, whileMarked } from "./versioned-map.ts";

test("a list is made again only after one of its maps has changed", () => {
  const blocks = new Marked<string, number>(),
    up = new Marked<string, number>();
  let made = 0;
  const shown = whileMarked(
    () => blocks.mark + up.mark,
    () => {
      made += 1;
      return [...blocks].filter(([key, value]) => up.get(key) === value).map(([, value]) => value);
    },
  );
  assert.deepEqual([shown(), shown(), made], [[], [], 1]);
  blocks.set("a", 1);
  assert.deepEqual([shown(), made], [[], 2]);
  up.set("a", 1);
  assert.deepEqual([shown(), shown(), made], [[1], [1], 3]);
  blocks.set("a", 2);
  assert.deepEqual(shown(), []);
  up.set("a", 2);
  assert.deepEqual(shown(), [2]);
  up.delete("a");
  assert.deepEqual(shown(), []);
  up.set("a", 2);
  blocks.clear();
  assert.deepEqual(shown(), []);
});
