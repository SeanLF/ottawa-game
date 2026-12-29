import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLES } from "../contracts/city.ts";
import { ending, lifts } from "./ending.ts";

test("an arrest ends at the court house by a fade, never by the sped-up trip", () => {
  for (const city of STYLES) {
    const out = ending("arrest", 100, city);
    assert.equal(out.place, "court");
    assert.equal(out.how, "fade");
    assert.notEqual(out.how, "trip");
  }
});
test("empty health ends at the hospital, or at whichever place serves when a city has none", () => {
  const out = ending("down", 0, "today");
  assert.equal(out.place, "hospital");
  assert.equal(out.how, "fade");
  assert.notEqual(out.how, "trip");
  for (const city of STYLES) {
    const one = ending("down", 0, city);
    assert.ok(one.place === "hospital" || one.place === "court", `${city}: ${one.place}`);
    assert.equal(one.how, "fade");
    assert.notEqual(one.how, "trip");
  }
});
test("a shot, crash or fall that empties health goes to the hospital", () => {
  for (const cause of ["down", "fall"] as const) {
    const out = ending(cause, 0, "today");
    assert.equal(out.place, "hospital");
    assert.equal(out.how, "fade");
  }
});
test("a stumble or light fall keeps him where he was", () => {
  assert.deepEqual(ending("fall", 100, "today"), { place: "here", how: "stay" });
  assert.deepEqual(ending("fall", 1, "old"), { place: "here", how: "stay" });
  assert.deepEqual(ending("down", 25, "today"), { place: "here", how: "stay" });
});
test("the fade never lifts before the place is loaded, and at the latest after nine seconds", () => {
  assert.equal(lifts(false, 0, 0), false);
  assert.equal(lifts(false, 0, 8.99), false);
  assert.equal(lifts(true, 0, 0.05), true);
  assert.equal(lifts(false, 0, 9), true);
  assert.equal(lifts(false, 10, 19), true);
});
