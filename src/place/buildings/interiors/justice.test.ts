import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLES } from "../../../base/contracts/city.ts";
import { HALLS } from "./halls.ts";
import { calls, courtFor, dockOf, ready } from "./justice.ts";

test("every arrest in every city ends before a judge who sits there", () => {
  for (const style of STYLES)
    for (let leaves = 1; leaves <= 5; leaves += 1) {
      const id = courtFor({ leaves, style });
      assert.ok(dockOf(id), `${style}, ${leaves}: no dock in ${id}`);
    }
});
test("small things are heard in the Court House, the worst in the Supreme Court when that is there", () => {
  assert.equal(courtFor({ leaves: 1, style: "today" }), "court");
  assert.equal(courtFor({ leaves: 3, style: "today" }), "court");
  assert.equal(courtFor({ leaves: 5, style: "today" }), HALLS.some((h) => h.id === "supreme") ? "supreme" : "court");
  assert.equal(courtFor({ leaves: 5, style: "solarpunk" }), "court");
});
test("a hall that somebody calls for is told once it can be shown", async () => {
  let there = false;
  calls.ready = () => there;
  let told = false;
  const waits = ready("court").then(() => {
    told = true;
  });
  assert.equal(calls.id, "court");
  await new Promise((r) => {
    setTimeout(r, 150);
  });
  assert.equal(told, false);
  there = true;
  await waits;
  assert.equal(told, true);
});
