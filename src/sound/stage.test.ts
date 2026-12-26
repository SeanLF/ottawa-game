import assert from "node:assert/strict";
import { test } from "node:test";
import { named } from "../events/on.ts";
import songs1 from "./music.json" with { type: "json" };
import { nearest, share, stages, yields } from "./stage.ts";

const known = new Set(Object.values(songs1).flat().map(({ id }) => id));
test("every stage belongs to an event and plays songs that exist", () => {
  for (const { id, songs, full, reach } of stages) { assert.ok(named.some((e) => e.id === id), id); assert.ok(full < reach); assert.ok(songs.length > 2); for (const s of songs) assert.ok(known.has(s), s); }
});
test("the jazz sounds in the park on a June evening, and neither in July nor at noon nor across town", () => {
  assert.equal(nearest(426, 184, 6, 20, "today")?.stage.id, "park-jazz");
  assert.equal(nearest(426, 184, 7, 20, "today"), null);
  assert.equal(nearest(426, 184, 6, 12, "today"), null);
  assert.equal(nearest(0, 0, 6, 20, "today"), null);
});
test("nearer is louder, up to the front row", () => { const s = { full: 14, reach: 95 }; assert.equal(share(5, s), 1); assert.ok(share(30, s) > share(60, s)); assert.equal(share(95, s), 0); });
test("the radio does not flicker at the edge: it goes silent nearer than it comes back", () => { assert.ok(!yields(false, 0.1)); assert.ok(yields(true, 0.1)); assert.ok(yields(false, 0.2)); assert.ok(!yields(true, 0.05)); });
