import assert from "node:assert/strict";
import { test } from "node:test";
import { fill, type Piece } from "./furnish.ts";
import places from "./places.json" with { type: "json" };
import type { Plan } from "./plan.ts";
import { dreamed } from "./solarpunk-plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  up = await fetch(`${CITY}/frame`).then(
    (r) => r.ok,
    () => false,
  ),
  skip = up ? false : "the data server is away";
const ask = async <T>(path: string): Promise<T> => (await fetch(CITY + path)).json() as Promise<T>;
const own = places.kit as unknown as Piece[];

test("the winter garden keeps every room, gives each a use, and names no shop of today", { skip }, async () => {
  const plan = await ask<Plan>("/indoor"),
    after = dreamed(plan),
    today = new Set(plan.stories.flatMap((s) => s.rooms.map((r) => r.name)).filter(Boolean));
  assert.deepEqual(dreamed(plan), after);
  plan.stories.forEach((s, k) =>
    s.rooms.forEach((r, q) => {
      const now = after.stories[k].rooms[q];
      assert.deepEqual([now.at, now.area, now.shut, now.door], [r.at, r.area, r.shut, r.door]);
      if (!r.shut) assert.ok(now.name && now.goods?.length && !today.has(now.name), now.name);
    }),
  );
  const names = after.stories
    .flatMap((s) => s.rooms)
    .filter((r) => !r.shut)
    .map((r) => r.name);
  for (const must of [
    "Tool library",
    "Repair workshop",
    "Playground",
    "Winter greenhouse",
    "Food hall",
    "Bakery",
    "Theatre",
    "Clothes library",
  ])
    assert.ok(names.includes(must), must);
});
test("no room of the winter garden is empty", { skip }, async () => {
  const after = dreamed(await ask<Plan>("/indoor")),
    pieces = [
      ...(await ask<Piece[]>("/models/shop/index.json")),
      ...(await ask<Piece[]>("/models/shop/winter.json")),
      ...own,
    ],
    poor: string[] = [];
  for (const s of after.stories)
    s.rooms.forEach((r, k) => {
      if (r.shut || r.area < 40 || !r.door) return;
      const n = fill(r, s.floor, pieces, k + 1 + s.level * 400).length;
      if (n < Math.max(4, r.area * 0.02)) poor.push(`${r.name} on level ${s.level}: ${n} on ${Math.round(r.area)} m2`);
    });
  assert.deepEqual(poor, []);
});
