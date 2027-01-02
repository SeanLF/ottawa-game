import assert from "node:assert/strict";
import { test } from "node:test";
import { runs } from "./balance.ts";
import { rules } from "./pursuit.ts";

test("with five leaves nobody drives away, and he gets away only when he hides", () => {
  assert.equal(rules.balance[5], null);
  assert.ok(runs(5, 10).filter((a) => a.lost !== null).length <= 1, "nobody drives away from five");
  assert.ok(
    runs(5, 10, 1).filter((a) => a.lost !== null).length >= 8,
    "whoever leaves the car and hides gets away from five",
  );
});
