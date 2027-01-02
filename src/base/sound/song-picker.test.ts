import assert from "node:assert/strict";
import { test } from "node:test";
import lists from "./radio.json" with { type: "json" };
import {
  around,
  away,
  back,
  bans,
  liked,
  loves,
  MODES,
  next,
  shelf,
  skipped,
  upcoming,
  wanted,
} from "./song-picker.ts";

test("no song comes twice in a row where there is another one, and a list of one repeats", () => {
  for (const all of Object.values(lists))
    for (const last of all)
      for (const roll of [0, 0.4, 0.999, 1]) assert.equal(next(all, last.id, roll).id === last.id, all.length === 1);
});
test("a chase has its own music, and the one of the 1890s is a piano", () => {
  assert.deepEqual(
    [wanted("today", false), wanted("today", true), wanted("old", true), wanted("cyberpunk", false)],
    ["today", "chase", "oldchase", "cyberpunk"],
  );
});
test("a song skipped twice stays away, and a list never runs dry", () => {
  const all = ["a", "b", "c", "d"].map((id) => ({ id })),
    once = skipped({}, "a"),
    twice = skipped(once, "a");
  assert.equal(away(once, "a"), false);
  assert.deepEqual(
    liked(all, twice).map((s) => s.id),
    ["b", "c", "d"],
  );
  assert.equal(liked(all, skipped(skipped(twice, "b"), "b")).length, 4);
});
test("a heart is given and taken back", () => {
  assert.deepEqual(loves(loves([], "a"), "b"), ["a", "b"]);
  assert.deepEqual(loves(["a", "b"], "a"), ["b"]);
});
test("never play this keeps a song away until he takes it back", () => {
  const banned = bans({}, "a");
  assert.equal(away(banned, "a"), true);
  assert.equal(away(bans(banned, "a"), "a"), false);
  const all = ["a", "b", "c", "d"].map((id) => ({ id }));
  for (const roll of [0, 0.5, 0.999]) assert.notEqual(upcoming(all, banned, null, "b", roll).id, "a");
});
test("the song he asks for plays next, and back goes through what has played", () => {
  const all = ["a", "b", "c"].map((id) => ({ id }));
  assert.equal(upcoming(all, {}, "c", "a", 0).id, "c");
  assert.notEqual(upcoming(all, {}, "gone", "a", 0).id, "a");
  assert.deepEqual(back(["a", "b", "c"]), { played: ["a"], asked: "b" });
  assert.deepEqual(back(["a"]), { played: [], asked: "a" });
  assert.deepEqual(back([]), { played: [], asked: null });
});
test("left and right go round the stations, up and down between songs, radio and off", () => {
  assert.equal(around(MODES, "radio", 1), "off");
  assert.equal(around(MODES, "songs", -1), "off");
  assert.equal(around(["a", "b", "c"], "c", 1), "a");
  assert.equal(around(["a", "b", "c"], "gone", -1), "c");
  assert.ok(!shelf([]).includes("favourites"));
  assert.ok(shelf(["x"]).includes("favourites"));
});
