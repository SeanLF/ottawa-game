import assert from "node:assert/strict";
import { test } from "node:test";
import { HALLS } from "../../place/buildings/interiors/halls.ts";
import { kinds } from "../../place/buildings/interiors/premises.ts";
import { beeps, STOPS } from "./alarm-bell.ts";
import table from "./weapon-free-rooms.json" with { type: "json" };
import { quiet } from "./weapon-free-rooms.ts";

test("every hall and every kind of shop says whether a weapon stays away", () => {
  assert.deepEqual(
    ["mall", ...HALLS.map((h) => h.id)].filter((id) => !(id in table.halls)),
    [],
  );
  assert.deepEqual(
    kinds.map((k) => k.id).filter((id) => !(id in table.shops)),
    [],
  );
});
test("Parliament, washrooms and every house nobody has decided about are quiet", () => {
  for (const hall of ["senate", "west", "centre", "nowhere"]) assert.equal(quiet({ hall }), true, hall);
  assert.equal(quiet({ hall: "mall" }), false);
  assert.equal(quiet({ hall: "mall" }, "Washrooms"), true);
  assert.equal(quiet({ shop: "worship" }), true);
  assert.equal(quiet({}), true);
});
test("the alarm beeps three times in four seconds and is quiet after its time", () => {
  let many = 0;
  for (let t = 0; t < 60; t += 0.016)
    if (beeps(t - 0.016, t)) {
      many += 1;
      assert.ok(t < STOPS + 0.02);
    }
  assert.equal(many, 15);
});
