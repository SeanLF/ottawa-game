import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("no batch grows its number of slots, because WebGPU keeps reading the old tables and things swap shapes", () => {
  const found = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(
    (file) =>
      file.endsWith(".ts") &&
      !file.endsWith(".test.ts") &&
      readFileSync(`src/${file}`, "utf8").includes("setInstanceCount("),
  );
  assert.deepEqual(found, []);
});
