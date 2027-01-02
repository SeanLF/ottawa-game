import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLES } from "../../base/contracts/city.ts";
import { ending, lifts } from "./respawn.ts";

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
test("the fade lifts only with the curtain open, the place loaded and him there, and at latest after nine seconds", () => {
  const at = (open: boolean, far: number, loaded: boolean, t: number) => lifts({ open, far, loaded, since: 0, t });
  assert.equal(at(false, 0, true, 5), false);
  assert.equal(at(true, 30, true, 5), false);
  assert.equal(at(true, 0, false, 5), false);
  assert.equal(at(true, 0, true, 5), true);
  assert.equal(at(true, 0, true, 0.1), false);
  assert.equal(at(false, 300, false, 8.99), false);
  assert.equal(at(false, 300, false, 9), true);
  assert.equal(at(false, 300, false, 20), true);
});
