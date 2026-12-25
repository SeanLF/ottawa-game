import assert from "node:assert/strict";
import { test } from "node:test";
import lists from "./music.json" with { type: "json" };
import { away, liked, next, skipped, wanted } from "./songs.ts";

test("no song comes twice in a row where there is another one, and a list of one repeats", () => {
  for (const all of Object.values(lists)) for (const last of all) for (const roll of [0, 0.4, 0.999, 1]) assert.equal(next(all, last.id, roll).id === last.id, all.length === 1);
});
test("a chase has its own music, and the one of the 1890s is a piano", () => {
  assert.deepEqual([wanted("today", false), wanted("today", true), wanted("old", true), wanted("cyberpunk", false)], ["today", "chase", "oldchase", "cyberpunk"]);
});
test("a song skipped twice stays away, and a list never runs dry", () => {
  const all = ["a", "b", "c", "d"].map((id) => ({ id })), once = skipped({}, "a"), twice = skipped(once, "a");
  assert.equal(away(once, "a"), false);
  assert.deepEqual(liked(all, twice).map((s) => s.id), ["b", "c", "d"]);
  assert.equal(liked(all, skipped(skipped(twice, "b"), "b")).length, 4);
});
