import assert from "node:assert/strict";
import test from "node:test";
import { along, ring } from "./sleeve-shape.ts";

test("a sleeve is wide enough for his arm and shows a finger of shirt only in the 1890s", () => {
  for (const shirt of [false, true]) {
    const rows = along(shirt);
    for (const { u, r } of rows.filter((one) => !one.shirt && one.u < 0.95))
      for (let a = 0; a < 6; a += 0.5) assert.ok(r * ring(u, a) > 0.03, `${u} ${r}`);
    assert.equal(
      rows.some((one) => one.shirt),
      shirt,
    );
    assert.ok(Math.max(...rows.map((one) => one.u)) < 1.05);
  }
});
