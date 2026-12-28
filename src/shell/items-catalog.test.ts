import assert from "node:assert/strict";
import { test } from "node:test";
import kinds from "../../builder/kinds.json" with { type: "json" };
import { withWorks } from "../furniture/works.ts";
import { catalog } from "./items-catalog.ts";

const all = withWorks({ kinds, rows: {} } as unknown as Parameters<typeof withWorks>[0]),
  rows = Object.values(all.rows ?? {}).flat() as [kind: number, ...rest: unknown[]][],
  words = new Map(
    rows.flatMap((row): [number, string[]][] =>
      typeof row.at(-1) === "string" ? [[row[0], [String(row.at(-1))]]] : [],
    ),
  ),
  shown = catalog(all.kinds ?? [], words),
  titles = shown.map(({ title }) => title);
test("one shape stands once, also when two cities have a kind of it", () => {
  for (const [one, again] of [
    ["books", "books_way"],
    ["chess", "chess_way"],
    ["picnic", "picnic_way"],
    ["planter", "planter_way"],
    ["climber", "climb_way"],
  ]) {
    assert.ok(titles.includes(one), one);
    assert.ok(!titles.includes(again), again);
  }
  assert.equal(new Set(titles).size, titles.length);
});
test("words on a plaque are no items, the board under them is", () => {
  assert.ok(titles.includes("credit_board"));
  assert.ok(!titles.some((title) => /credit_line|hut_name|Bronze|BeaverTails/.test(title)));
});
test("food huts stand with the stalls, not with the art", () => {
  for (const { title, group } of shown) if (title.startsWith("hut_")) assert.equal(group, "Stalls and patios");
});
