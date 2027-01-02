import assert from "node:assert/strict";
import { test } from "node:test";
import { boatRow, fits, navigable, paceAt, paddle, type Water } from "./boat-rules.ts";

const at = { x: 0, y: 0, z: 0, face: 0, v: 0 };
test("a paddle stroke gathers way, steers, and glides when released", () => {
  const wet = () => 0,
    driven = paddle(at, "canoe", 1, 0.5, 1, wet);
  assert.ok(driven.v > 0 && driven.face < 0 && driven.x > 0);
  const coast = paddle(driven, "canoe", 0, 0, 1, wet);
  assert.ok(coast.v > 0 && coast.v < driven.v && coast.x > driven.x);
});
test("the hull stops at dry banks, lock barriers, and drops in water level", () => {
  for (const water of [(x: number) => (x < 6 ? 0 : null), (x: number) => (x < 6 ? 0 : -2)]) {
    let own = at;
    for (let k = 0; k < 160; k += 1) own = paddle(own, "canoe", 1, 0, 0.05, water);
    assert.ok(own.x <= 3.5 && fits(own, "canoe", water));
    assert.equal(own.v, 0);
  }
  assert.equal(
    fits(at, "tour", (x) => (Math.abs(x) < 6 ? 0 : null)),
    false,
  );
});

test("boating opens in May and closes after October, and stays closed on ice", () => {
  assert.equal(navigable(4, 0), false);
  assert.equal(navigable(5, 0), true);
  assert.equal(navigable(10, 0), true);
  assert.equal(navigable(11, 0), false);
  assert.equal(navigable(5, 0.2), false);
});
test("the police boat goes fast on a river and slow on the canal, and a kayak as ever", () => {
  const across =
      (wide: number): Water =>
      (_, y) =>
        Math.abs(y) < wide / 2 ? 0 : null,
    row = boatRow["police-boat"],
    at = { x: 0, y: 0, face: 0 };
  assert.ok(row.narrow);
  assert.equal(paceAt(at, row, across(26)), row.narrow.pace);
  assert.equal(paceAt({ ...at, y: 9 }, row, across(26)), row.narrow.pace);
  assert.equal(paceAt(at, row, across(120)), row.pace);
  assert.equal(paceAt({ ...at, y: 55 }, row, across(120)), row.pace);
  assert.equal(paceAt(at, boatRow.kayak, across(10)), boatRow.kayak.pace);
});
