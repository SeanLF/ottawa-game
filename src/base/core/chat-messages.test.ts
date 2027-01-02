import assert from "node:assert/strict";
import { test } from "node:test";
import feats from "../../play/achievements/feats.json" with { type: "json" };
import { added, reads, since, type Word } from "./chat-messages.ts";

test("every achievement stays long enough to read it at a calm 200 words a minute", () => {
  for (const { title, line, reward } of feats) {
    const text = `${title} ${line} ${reward}`,
      words = text.split(/\s+/).length;
    assert.ok(reads(text) >= (words / 200) * 60_000, title);
  }
});
test("the newest stands first, the same words stand there once, and the list does not grow for ever", () => {
  let all: Word[] = [];
  for (let k = 0; k < 100; k += 1) all = added(all, { title: `t${k % 60}`, line: "", at: k });
  assert.equal(all[0].at, 99);
  assert.equal(all.length, 40);
  assert.equal(new Set(all.map((w) => w.title)).size, 40);
});
test("how long ago it was", () => {
  assert.deepEqual(
    [5000, 61_000, 7_300_000].map((ms) => since(0, ms)),
    ["now", "1 min ago", "2 hrs ago"],
  );
});
