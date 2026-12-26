import assert from "node:assert/strict";
import { test } from "node:test";
import { waitSays } from "./shut.ts";

test("a shut door says what time it is and when it opens", () => {
  assert.equal(waitSays({ days: 0, hour: 11 }, 2.24), "It's 2:14. Wait until it opens at 11:00");
  assert.equal(waitSays({ days: 1, hour: 9.5 }, 21), "It's 21:00. Wait until it opens tomorrow at 9:30");
  assert.equal(waitSays({ days: 3, hour: 10 }, 12), "It's 12:00. Wait 3 days until it opens at 10:00");
});
