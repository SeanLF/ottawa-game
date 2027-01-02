import assert from "node:assert/strict";
import { test } from "node:test";
import { HALLS } from "../../place/buildings/interiors/halls.ts";
import { line, type Now, places, rows } from "./rules.ts";

const far: Now = { t: 1000, last: -Infinity, x: 9999, y: 9999, open: true, event: null },
  none = new Set<string>();
test("every place of the list is a house he can walk into, where it stands", () => {
  for (const p of places) {
    const h = HALLS.find((one) => one.name === p.name);
    assert.ok(h, p.name);
    assert.ok(Math.hypot(h.at[0] - p.at[0], h.at[1] - p.at[1]) < 2, p.name);
  }
});
test("nothing comes at once, then the house beside him, what is on, and what the menu has", () => {
  const [
    {
      at: [x, y],
      name,
    },
  ] = places;
  assert.equal(line(none, { ...far, t: 30, x, y }), null);
  assert.equal(line(none, { ...far, x, y, event: "Bluesfest" })?.id, `in ${name}`);
  assert.equal(line(none, { ...far, x, y, open: false, event: "Bluesfest" })?.id, "on Bluesfest");
  assert.equal(line(none, far)?.id, "cities");
  assert.equal(line(new Set(["cities"]), { ...far, t: 300 }), null);
});
test("each comes once, and they keep their distance", () => {
  assert.equal(line(new Set(rows.map((r) => r.id)), far), null);
  assert.equal(line(none, { ...far, last: 900 }), null);
  const [
    {
      at: [x, y],
    },
  ] = places;
  assert.ok(line(none, { ...far, last: 900, x, y }));
  assert.equal(line(none, { ...far, last: 980, x, y }), null);
});
