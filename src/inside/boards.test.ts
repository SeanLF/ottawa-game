import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { blueprint } from "./blueprint.ts";

const DIR = new URL("halls/", import.meta.url), halls = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => blueprint.parse(JSON.parse(readFileSync(new URL(f, DIR), "utf8"))));
test("each sign hangs in a doorway, high enough to walk under, and every chamber has one from the entrance hall", () => {
  for (const h of halls) for (const b of h.boards) {
    const way = h.ways.find(({ box: [x0, y0, x1, y1], level }) => level === b.level && b.at[0] > x0 && b.at[0] < x1 && b.at[1] > y0 && b.at[1] < y1);
    assert.ok(way && b.up - b.wide / 8 > 2.3 && b.up + b.wide / 8 < way.high, `${h.id} ${b.en}`);
  }
  const names = halls.find((h) => h.id === "centre")!.boards.slice(0, 3).map((b) => b.en);
  assert.deepEqual(names, ["Library of Parliament", "House of Commons", "Senate"]);
});
