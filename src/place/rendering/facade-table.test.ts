import assert from "node:assert/strict";
import { test } from "node:test";
import { dyed } from "../buildings/houses/mesh-builder.ts";
import buildings from "../buildings/landmarks/buildings.json" with { type: "json" };
import styles from "../buildings/landmarks/styles.json" with { type: "json" };
import { CHOICE, CITY, finishAt, LOOKS, ROWS_IN_ALL, rowOf, single, surfaceOf } from "./facade-table.ts";
import table from "./openings.json" with { type: "json" };

test("walls keep brick, while trim, boards, metal and stone keep their own finish", () => {
  assert.equal(finishAt(dyed("#aa6644", "brick")[3]), "brick");
  assert.equal(finishAt(dyed("#c9c2b0", "plaster")[3]), "paint");
  assert.equal(finishAt(dyed("#e8e4d8", "boards")[3]), "boards");
  assert.equal(finishAt(dyed("#4a4c58", "metal")[3]), "metal");
  assert.equal(finishAt(dyed("#b3b0a1", "stone")[3]), "ashlar");
  assert.equal(finishAt(dyed("#8a8a82", "block")[3]), "paint");
});
const idOf = (look: string): number => {
  const [name, style = "0"] = look.split(":");
  return LOOKS.indexOf(name) * 8 + Number(style);
};
test("pale ashlar keeps its stone finish with less wear", () => {
  assert.equal(finishAt(idOf("ashlar:1") / 512), "ashlar");
  assert.equal(surfaceOf(idOf("ashlar:1")).wear, 0.18);
  assert.equal(surfaceOf(idOf("ashlar")).wear, 1);
  assert.equal(surfaceOf(CITY).wear, 1);
});
test("a light flat roof can use a higher albedo without lifting other roofs", () => {
  assert.equal(surfaceOf(idOf("flat:1")).roofLight, 0.24);
  assert.equal(surfaceOf(idOf("flat")).roofLight, 0.115);
  assert.equal(surfaceOf(CITY).roofLight, 0.115);
});
test("every row of the window table names a look, opens above its sill and leaves wall between the windows", () => {
  for (const [look, row] of Object.entries(table.looks)) {
    assert.ok(idOf(look) >= 0, look);
    assert.deepEqual(rowOf(idOf(look)), row, look);
    assert.ok(row.sill < row.head && row.head <= 1 && row.share <= 0.5, look);
  }
});
test("every building in storeys has windows", () => {
  const inStoreys = buildings.filter((b) => b.plain.startsWith("storeys"));
  for (const b of inStoreys) assert.ok(rowOf(idOf(b.plain)), b.file);
});
test("a style keeps its windows whatever its wall is made of", () => {
  assert.deepEqual(rowOf(idOf("rows:1")), rowOf(idOf("rows")));
  assert.equal(finishAt((idOf("rows:1") + 0.0) / 512), "brick");
  assert.equal(finishAt(idOf("copper") / 512), "copper");
  assert.equal(rowOf(idOf("hall:5"))?.top, "round");
  assert.equal(rowOf(idOf("brick")), undefined);
});

test("dormers, church windows and other single windows open however small they are", () => {
  for (const look of ["pane", "arch", "curtain:3"]) assert.ok(single(rowOf(idOf(look))!), look);
});
test("every kind of ordinary building has as many different fronts as the walls choose from", () => {
  assert.equal(CITY + table.city.length * CHOICE, ROWS_IN_ALL);
  for (const { says, rows } of table.city) {
    assert.equal(new Set(rows.map((r) => JSON.stringify(r))).size, CHOICE, says);
    for (const r of rows) assert.ok(r.sill < r.head && r.head <= 1 && r.share <= 0.5, says);
  }
});
const BLANK: Record<string, string> = {
  granite: "the National Gallery and the court steps have their own glass",
  ribbed: "the National Arts Centre is a closed concrete box",
  concrete: "the War Museum has slits of its own",
  ashlar: "City Hall and the Court House set their own bays",
  plaster: "the Art Gallery sets its own bays",
};
test("every building of ours has windows in its walls, or a reason why not", () => {
  for (const b of buildings) assert.ok(rowOf(idOf(b.plain)) ?? BLANK[b.plain.split(":")[0]], `${b.name}: ${b.plain}`);
  for (const [name, { look }] of Object.entries(styles))
    if (name !== "monument") assert.ok(rowOf(idOf(look)), `${name}: ${look}`);
});
