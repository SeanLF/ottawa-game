import assert from "node:assert/strict";
import { test } from "node:test";
import lines from "./lines.json" with { type: "json" };
import { filled, lineFor } from "./progress-lines.ts";

test("near a place he reads about it, elsewhere about the town", () => {
  const some = [{ says: "locks", at: [0, 0] }, { says: "falls", at: [5000, 0] }, { says: "town" }];
  assert.equal(lineFor(some, 10, 10, "", 0), "locks");
  assert.equal(lineFor(some, 10, 10, "", 0.99), "town");
  assert.equal(lineFor(some, 2500, 0, "", 0.99), "town");
});
test("the same line does not come twice in a row, and every line can come", () => {
  for (const { says, at = [9e5, 9e5] } of lines) {
    for (let d = 0; d < 1; d += 0.005) assert.notEqual(lineFor(lines, at[0], at[1], says, d), says);
    assert.ok(Array.from({ length: 400 }, (_, k) => lineFor(lines, at[0], at[1], "", k / 400)).includes(says), says);
  }
});
test("the bar never stands at zero and never goes back", () => {
  const way = [filled(false, 0), filled(true, 0), filled(true, 0.01), filled(true, 0.5), filled(true, 1)];
  assert.ok(way[0] > 0);
  assert.equal(way.at(-1), 1);
  for (let k = 1; k < way.length; k += 1) assert.ok(way[k] > way[k - 1]);
});
