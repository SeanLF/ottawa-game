import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("no sound goes round the volume slider", () => {
  const src = new URL("../", import.meta.url), past = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.startsWith("sound/out")).filter((f) => readFileSync(new URL(f, src), "utf8").includes(".destination"));
  assert.deepEqual(past, []);
});
