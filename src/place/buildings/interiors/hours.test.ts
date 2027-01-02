import assert from "node:assert/strict";
import { test } from "node:test";
import { full } from "./hours.ts";

test("the halls are alive from ten to twenty in every month, fullest in December, and nearly empty at night", () => {
  for (let month = 1; month <= 12; month += 1) {
    for (let hour = 10; hour <= 20; hour += 0.25)
      assert.ok(full(hour, month) > 0.6, `month ${month}, ${hour} h: ${full(hour, month)}`);
    assert.ok(full(3, month) < 0.05);
    assert.ok(full(14, month) <= full(14, 12));
  }
});
