import assert from "node:assert/strict";
import { test } from "node:test";
import { type Dressed, mismatches } from "./mismatch.ts";

const fine: Dressed = {
  name: "bus",
  drawn: true,
  lost: false,
  picture: false,
  needs: new Set(["position", "own"]),
  has: ["position", "normal", "own"],
};
test("a material that reads what its shape carries is fine", () => {
  assert.deepEqual(mismatches(fine), []);
});
test("a lost shader, a lost picture and data that is missing or unread are each named", () => {
  assert.deepEqual(mismatches({ ...fine, drawn: false }), ["bus: not drawn"]);
  assert.deepEqual(mismatches({ ...fine, picture: true }), ["bus: picture lost"]);
  assert.deepEqual(mismatches({ ...fine, needs: new Set(["color"]) }), ["bus: shape has no color"]);
  assert.deepEqual(mismatches({ ...fine, lost: true, has: ["position", "own", "tile"] }), [
    "bus: shader lost",
    "bus: nobody reads tile",
  ]);
});
