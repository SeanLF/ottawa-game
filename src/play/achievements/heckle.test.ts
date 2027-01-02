import assert from "node:assert/strict";
import { test } from "node:test";
import { type Heckle, heckled, QUIET } from "./heckle.ts";
import table from "./heckles.json" with { type: "json" };
import { row } from "./rules.ts";

const all: Heckle[] = table.map(({ id, when, says }) => ({ id, says, when: row.shape.when.parse(when) })),
  at = (t: number) => ({ t, month: 7, hour: 12, city: "today" as const });
test("he hears each line of a row before one comes again, and never two at once", () => {
  const ran = all.find((h) => h.id === "ran")!,
    e = { what: "ran" as const, kind: "person", much: 9 },
    heard: string[] = [];
  let tongue = QUIET;
  for (let t = 0; t < 40 * ran.says.length; t += 1) {
    const r = heckled(all, tongue, e, at(t));
    tongue = r.tongue;
    if (r.says) heard.push(r.says);
  }
  assert.deepEqual(new Set(heard.slice(0, ran.says.length)), new Set(ran.says));
  assert.ok(heard.length < (40 * ran.says.length) / 10);
});
test("the remark about the same water waits for the second time", () => {
  const e = { what: "fell" as const, kind: "canal", much: 1 },
    first = heckled(all, QUIET, e, at(0));
  assert.equal(first.says, null);
  assert.ok(heckled(all, first.tongue, e, at(60)).says);
});
test("each remark fits the card, and no row makes fun of children or of what happens at the memorial", () => {
  for (const { id, when, says } of all)
    for (const s of says) {
      assert.ok(s.length <= 90, `${id}: ${s}`);
      assert.ok(!when.kinds?.some((k) => k === "memorial" || k === "child"));
    }
});
