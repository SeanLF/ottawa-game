import assert from "node:assert/strict";
import { test } from "node:test";
import { standIn } from "./standin.ts";

const list = ["Female_Adult_01", "Male_Adult_01", "Male_Adult_02"].map((id) => ({ id }));
test("whoever is of the same build takes the saddle first", () => {
  assert.equal(
    standIn(list, 2, (k) => k !== 2),
    1,
  );
});
test("anybody is better than an empty saddle", () => {
  assert.equal(
    standIn(list, 2, (k) => k === 0),
    0,
  );
});
test("with nobody there it says so", () => {
  assert.equal(
    standIn(list, 2, () => false),
    -1,
  );
});
