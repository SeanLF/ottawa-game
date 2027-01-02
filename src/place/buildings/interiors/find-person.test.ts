import assert from "node:assert/strict";
import { test } from "node:test";
import wardrobe from "../../../life/people/wardrobe.json" with { type: "json" };
import { inRobe } from "./find-person.ts";
import { HALLS } from "./halls.ts";

const every = Object.keys(wardrobe.people).map((id) => ({ id }));
test("everybody a hall names is a body the game loads", () => {
  const names = new Set(every.map((one) => one.id));
  for (const h of HALLS) {
    for (const p of h.people) if (p.body) assert.ok(names.has(p.body), `${h.id}: ${p.body}`);
    for (const id of h.cast) assert.ok(names.has(id), `${h.id}: ${id}`);
  }
});
test("the nine on the supreme bench sit in robes", () => {
  const h = HALLS.find((one) => one.id === "supreme")!,
    bench = h.people.filter((p) => p.level === 2 && p.act === "sit" && p.body && p.at[1] > 43);
  assert.equal(bench.length, 9);
  for (const p of bench) assert.ok(inRobe(h.things, p.level, p.at), `${p.at}`);
});
