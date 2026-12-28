import assert from "node:assert/strict";
import { test } from "node:test";
import { dyed } from "../houses/sink.ts";
import { finishAt, LOOKS, rowOf } from "./part.ts";
import table from "./openings.json" with { type: "json" };
import buildings from "../parts/buildings.json" with { type: "json" };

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
test("every row of the window table names a look, opens above its sill and leaves wall between the windows", () => {
  for (const [look, row] of Object.entries(table.looks)) {
    assert.ok(idOf(look) >= 0, look);
    assert.deepEqual(rowOf(idOf(look)), row, look);
    assert.ok(row.sill < row.head && row.head <= 1 && row.share <= 0.5, look);
  }
});
test("the Lord Elgin and every other building in storeys has windows", () => {
  const inStoreys = buildings.filter((b) => b.plain.startsWith("storeys"));
  assert.ok(inStoreys.some((b) => b.file === "lord-elgin"));
  for (const b of inStoreys) assert.ok(rowOf(idOf(b.plain)), b.file);
});
test("a style keeps its windows whatever its wall is made of", () => {
  assert.deepEqual(rowOf(idOf("rows:1")), rowOf(idOf("rows")));
  assert.equal(finishAt((idOf("rows:1") + 0.0) / 512), "brick");
  assert.equal(rowOf(idOf("hall:5"))?.top, "round");
  assert.equal(rowOf(idOf("brick")), undefined);
});
