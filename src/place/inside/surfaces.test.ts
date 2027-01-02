import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "./surfaces.json" with { type: "json" };
import { PICTURES, ROLES, SHARED, surfaceRow } from "./surface-rows.ts";

const PLAIN = new Set(["glow", "glass", "frost"]);

test("every inside role has a row, and only glow, glass and frost lack a picture or shared surface", () => {
  assert.deepEqual(Object.keys(raw).sort(), [...ROLES].sort());
  for (const role of ROLES) {
    const row = surfaceRow(role);
    const chosen = [row.picture, row.shared, row.none].filter((value) => value !== undefined);
    assert.equal(chosen.length, 1, role);
    if (PLAIN.has(role)) assert.equal(row.none, true, role);
    else assert.ok(row.picture || row.shared, role);
  }
});

test("every material of the dressed set except the named exceptions has a picture or a shared node", () => {
  for (const role of ROLES) {
    const row = surfaceRow(role);
    if (PLAIN.has(role)) continue;
    if (row.picture) assert.ok(PICTURES.includes(row.picture), role);
    else assert.ok(row.shared && SHARED.includes(row.shared), role);
  }
});
