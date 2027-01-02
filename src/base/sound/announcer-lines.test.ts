import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import table from "./announcer-lines.json" with { type: "json" };
import { type Call, called, callsOf } from "./announcer-lines.ts";

const FILES = new URL("../../../public/sounds/", import.meta.url),
  here = existsSync(FILES),
  STYLES = ["today", "old", "solarpunk", "cyberpunk"] as const,
  CALLS: Call[] = ["large", "rare", "level"];
test("every city has its own voice, and every line is there to be played", () => {
  for (const style of STYLES)
    for (const what of CALLS) {
      assert.ok(callsOf(style, what).length);
      for (const id of callsOf(style, what)) {
        assert.ok(id in table.clips && (!here || existsSync(new URL(`${id}.m4a`, FILES))), id);
      }
    }
});
test("he is not called out twice in a row within a minute and a half, unless it is a very rare one", () => {
  const last = { id: "shout-a1", at: 100 };
  assert.equal(called({ style: "today", what: "large", now: 150, last }, 0), null);
  assert.equal(called({ style: "today", what: "rare", now: 150, last }, 0), "shout-a2");
  assert.equal(called({ style: "today", what: "large", now: 191, last }, 0), "shout-a3");
});
