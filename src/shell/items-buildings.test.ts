import assert from "node:assert/strict";
import { test } from "node:test";
import { buildingRows, buildingSource, looseGas } from "./items-buildings.ts";

test("every building has one id, a real width and one of the five starting exhibits", async () => {
  const rows = buildingRows,
    names = new Set(rows.map((row) => row.name));
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  for (const name of ["Centre Block", "East Block", "Château Laurier", "Rideau Hall", "Gas station"])
    assert.ok(names.has(name), name);
  for (const row of rows) assert.ok(row.r > 0 && row.height > 0, row.id);
  const listed = await buildingSource.list();
  assert.equal(listed.length, rows.length);
  for (const item of listed) assert.ok(item.id.startsWith("building:") && item.group === "Buildings");
});

test("the loose gas parts are the five canopy pieces and nothing else", () => {
  const kind = (part: string) => ({ looks: [{ parts: [[part]] }] });
  for (const part of ["gas_deck@6x5@x", "gas_pumps@x", "gas_panels@6x5", "gas_sign@x", "gas_front@x"])
    assert.equal(looseGas(kind(part)), true, part);
  assert.equal(looseGas(kind("gas_price")), false);
  assert.equal(looseGas({ looks: [{ parts: [["bench"]] }] }), false);
});
