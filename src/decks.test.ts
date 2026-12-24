import assert from "node:assert/strict";
import { test } from "node:test";

test("every bridge edge knows the ground below it, or its pillars vanish", { skip: process.env.CITY ? false : "needs the city server (CITY=http://127.0.0.1:8318)" }, async () => {
  const { decks } = (await (await fetch(`${process.env.CITY}/bridges`)).json()) as { decks: { rings: number[][][] }[] };
  assert.ok(decks.length > 100);
  for (const d of decks) for (const r of d.rings) for (const p of r) assert.ok(p.length === 4 && p.every(Number.isFinite), JSON.stringify(p));
});
