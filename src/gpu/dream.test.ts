import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

const HOME = "src/draw/blocks/dream.ts";
test("the edge of the dreamed city has one home, so that nothing follows another wave", () => {
  const own = globSync("src/**/*.ts").filter(
    (f) =>
      !f.endsWith(".test.ts") && f !== HOME && /uniform\([^;]{0,90}uni\.uWave\.value/.test(readFileSync(f, "utf8")),
  );
  assert.deepEqual(own, []);
});
