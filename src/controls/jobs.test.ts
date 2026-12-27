import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

/** Pages and weapons that hand an action over while only one of them is open. */
const TURNS = ["close", "onward", "pick", "reload"];

test("the tennis court does not take the goose's key: an action has one place that answers it", () => {
  const at = new Map<string, Set<string>>();
  for (const file of globSync("src/**/*.{ts,tsx}")) {
    if (file.endsWith(".test.ts")) continue;
    for (const [, action] of readFileSync(file, "utf8").matchAll(/input\.on\("(\w+)"/g))
      at.set(action, (at.get(action) ?? new Set()).add(file));
  }
  assert.ok(at.size > 30);
  assert.deepEqual(
    [...at]
      .filter(([action, files]) => files.size > 1 && !TURNS.includes(action))
      .map(([action, files]) => [action, ...files]),
    [],
  );
});
