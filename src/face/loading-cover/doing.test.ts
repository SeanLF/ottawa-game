import assert from "node:assert/strict";
import { test } from "node:test";
import french from "../shell/fr.json" with { type: "json" };
import doing from "./doing.json" with { type: "json" };

test("every job on the loading screen is short, listed once and has a French line", () => {
  assert.equal(new Set(doing).size, doing.length);
  for (const job of doing) {
    assert.ok(job.length < 32, job);
    assert.ok(job in french, job);
  }
});
