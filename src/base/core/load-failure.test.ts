import assert from "node:assert/strict";
import { test } from "node:test";
import { missing } from "./load-failure.ts";

test("what does not arrive counts as nothing and is named", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  assert.equal(await Promise.reject(new Error("404")).catch(missing("the bridges")), null);
  assert.deepEqual(warn.mock.calls[0].arguments, ["the bridges did not arrive", "Error: 404"]);
});
