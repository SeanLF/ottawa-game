import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mark } from "./landmark-marks.ts";
import { openIn, parted, partRow, rows, standsIn } from "./landmark-parts.ts";

const GOOD = { of: "hall", part: "glass roof", file: "hall-roof-1", from: 2018, source: "https://example.org/hall" },
  MARK: Mark = { name: "Hall", file: rows[0].of, x: 1, y: 2, z: 3, turn: 0, own: [7], r: 5, mx: 1, my: 2, mid: true };

test("a part stands from its first year until the year it went", () => {
  assert.deepEqual(
    [1893, 2017, 2018, 2027].map((year) => standsIn({ from: 2018 }, year)),
    [false, false, true, true],
  );
  assert.deepEqual(
    [1893, 2010, 2011, 2027].map((year) => standsIn({ until: 2011 }, year)),
    [true, true, false, false],
  );
});
test("a part with an unknown name, without a year or without a source is refused", () => {
  assert.equal(partRow.safeParse(GOOD).success, true);
  for (const wrong of [{ part: "glas roof" }, { from: undefined }, { source: undefined }, { of: undefined }])
    assert.equal(partRow.safeParse({ ...GOOD, ...wrong }).success, false, JSON.stringify(wrong));
});
test("a landmark brings its parts along at its own place, and they own no building", () => {
  const [whole, ...parts] = parted([MARK]);
  assert.equal(whole, MARK);
  assert.deepEqual(
    parts.map((part) => part.file),
    rows.filter((row) => row.of === MARK.file).map((row) => row.file),
  );
  for (const part of parts)
    assert.deepEqual([part.x, part.y, part.z, part.r, part.mid, part.own, part.name], [1, 2, 3, 5, true, [], ""]);
  assert.deepEqual(parted([{ ...MARK, file: "elsewhere" }]).length, 1);
});
test("a yard is open while its part stands, up to its walls", () => {
  const row = rows.find(({ opens }) => opens);
  assert.ok(row?.opens);
  const [x, y] = [0, 1].map((c) => row.opens!.reduce((sum, p) => sum + p[c], 0) / row.opens!.length);
  assert.deepEqual([openIn(() => 1893, x, y), openIn(() => 2027, x, y)], [true, false]);
  const unasked = (): number => assert.fail("the year is asked only inside a yard");
  assert.equal(openIn(unasked, x + 40, y), false);
});
