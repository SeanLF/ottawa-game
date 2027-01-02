import assert from "node:assert/strict";
import { test } from "node:test";
import { DoubleSide, FrontSide, MeshStandardMaterial } from "three";
import { dress, isDressed } from "../../place/buildings/building-models/landmark-model.ts";
import { buildingRows, buildingSource, levelOf, looseGas, sizeOf, standsOn } from "./buildings.ts";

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

test("every building asks for close when the mark has it, and every part is dressed", async () => {
  for (const row of buildingRows)
    if (row.kind !== "gas") assert.equal(levelOf(row), row.levels.includes("close") ? "close" : "near", row.id);
  const stone = dress(new MeshStandardMaterial({ name: "cut_stone" }), false, "commissariat-bytown-museum"),
    open = dress(new MeshStandardMaterial({ name: "cut_stone" }), false, "chateau-laurier"),
    glass = dress(new MeshStandardMaterial({ name: "glass_window" }), true),
    authored = dress(new MeshStandardMaterial({ name: "parts_solid", side: DoubleSide }), false);
  for (const material of [stone, open, glass, authored]) assert.equal(isDressed(material), true, material.name);
  assert.equal(stone.side, FrontSide);
  assert.equal(open.side, DoubleSide);
  assert.equal(glass.side, DoubleSide);
  assert.equal(authored.side, DoubleSide);
  assert.ok(
    buildingRows.some((row) => row.levels.includes("close")),
    "no building asks for close",
  );
});

test("a building stands on its street level, with the foundation under the ground", () => {
  assert.equal(standsOn(-4), 0);
  assert.equal(standsOn(67), 67);
  assert.partialDeepStrictEqual(sizeOf({ r: 24, height: 12, box: [42, 40, 18.5, 0, 0, -4] }), {
    radius: 21,
    height: 14.5,
  });
  for (const row of buildingRows) assert.ok(sizeOf(row).height > 0.3, row.name);
});
