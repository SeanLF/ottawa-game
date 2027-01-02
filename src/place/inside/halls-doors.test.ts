import assert from "node:assert/strict";
import { test } from "node:test";
import { planOf } from "./blueprint.ts";
import { HALLS, hallDoors } from "./halls.ts";

test("when the hall doors do not arrive, the built-in doors stand in and it says so", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async () => new Response("{"));
  assert.deepEqual(
    await hallDoors(),
    HALLS.flatMap((h) => planOf(h).doors),
  );
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(warn.mock.calls[0].arguments[0], "the hall doors did not arrive");
  assert.match(String(warn.mock.calls[0].arguments[1]), /^SyntaxError/);
});
