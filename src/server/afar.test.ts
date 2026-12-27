import assert from "node:assert/strict";
import { test } from "node:test";
import { afar } from "./afar.ts";

test("only a page on another machine gets its data packed", () => {
  const own = new Set(["127.0.0.1", "100.64.0.1"]);
  assert.deepEqual(
    [
      {},
      { "x-forwarded-for": "100.64.0.1" },
      { "x-forwarded-for": "100.64.0.9" },
      { "x-forwarded-for": "203.0.113.5, 100.64.0.1" },
    ].map((h) => afar(h, own)),
    [false, false, true, true],
  );
});
