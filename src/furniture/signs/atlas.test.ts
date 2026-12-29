import assert from "node:assert/strict";
import { test } from "node:test";
import atlas from "./atlas.json" with { type: "json" };
import { signCell, signCellId, signShape } from "./index.ts";

interface Row {
  id: string;
  plate: [number, number, number, number];
  cell: number;
  word: [number, number] | null;
}
const rows = atlas.signs as unknown as Row[];
test("every drawn sign has a cell and its word sits at the centre of its plate", () => {
  for (const [k, row] of rows.entries()) {
    assert.equal(row.cell, k, row.id);
    if (!row.word) continue;
    const [, , wide, high] = row.plate;
    assert.ok(Math.abs(row.word[0] - row.plate[0]) <= wide * 0.02, `${row.id} across`);
    assert.ok(Math.abs(row.word[1] - row.plate[1]) <= high * 0.02, `${row.id} down`);
  }
});
test("the fixed road sign shapes take their cells from the sheet", () => {
  const cell = (id: string) => rows.findIndex((row) => row.id === id);
  assert.equal(signCell("stop_sign"), cell("stop"));
  assert.equal(signCell("stop_sign", ["ARRÊT"]), cell("stop_arr"));
  assert.equal(signCell("yield_sign"), cell("yield"));
  for (const id of ["speed_30", "speed_40", "speed_50", "no_parking", "no_entry", "one_way_left", "one_way_right"])
    assert.equal(signCell(id), cell(id), id);
  assert.equal(signShape("stop_sign", ["ARRÊT"]), "stop_arr");
  assert.equal(signShape("stop_sign", ["STOP"]), "stop_sign");
  assert.equal(signCellId("street_blade"), null);
});
