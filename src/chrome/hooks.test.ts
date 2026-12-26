import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("no part of the screen skips a hook, for then React throws all of it away", () => {
  const { status, stdout, stderr } = spawnSync("node_modules/.bin/oxlint", ["src", "--ignore-pattern", "*.ts"], { encoding: "utf8" });
  assert.equal(status, 0, stdout + stderr);
});
