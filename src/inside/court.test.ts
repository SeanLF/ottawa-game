import assert from "node:assert/strict";
import { test } from "node:test";
import { away, courted, eating, serves } from "./court.ts";
import { dreamed } from "./dreamed.ts";
import { fill, type Piece } from "./furnish.ts";
import { guests } from "./guests.ts";
import { on, opened, type Plan } from "./plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318", up = await fetch(`${CITY}/frame`).then((r) => r.ok, () => false), skip = up ? false : "the data server is away";
const ask = async <T>(path: string): Promise<T> => (await fetch(CITY + path)).json() as Promise<T>;
const both = async (): Promise<[string, Plan, boolean][]> => { const plan = courted(opened(await ask<Plan>("/indoor"))); return [["today", plan, false], ["solarpunk", dreamed(plan), true]]; };
const list = async () => (await Promise.all(["index", "winter", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))).flat();

test("the food court has forty to seventy tables, or the long tables for as many people", { skip }, async () => {
  for (const [city, plan, garden] of await both()) {
    const all = plan.stories.flatMap((s) => eating(s, garden)), tables = all.filter((p) => p.id.startsWith("dine")).length + all.filter((p) => p.id === "long_table").length * 2;
    assert.ok(tables >= 40 && tables <= 76, `${city}: ${tables} tables`);
    assert.ok(all.filter((p) => p.id === "divider" || p.id === "tree").length >= 8, `${city}: planting between them`);
    for (const s of plan.stories) for (const p of eating(s, garden)) assert.ok(on(s.plates, p.x, p.y) && !s.rooms.some((r) => on(r.floor, p.x, p.y)));
  }
});
test("every open food stall has a counter, a menu, a kitchen and somebody who serves", { skip }, async () => {
  const pieces = await list();
  for (const [city, plan] of await both()) for (const s of plan.stories) s.rooms.forEach((r, k) => {
    if (!serves(r) || !r.door || r.area < 40) return;
    const puts = fill(r, s.floor, pieces, k + 1 + s.level * 400), name = `${city}, ${r.name} on level ${s.level}, ${Math.round(r.area)} m2: ${puts.map((p) => p.id).join(" ")}`;
    for (const id of ["counter_", "menu"]) assert.ok(puts.some((p) => p.id.startsWith(id)), `${name} lacks ${id}`);
    assert.ok(puts.some((p) => p.id === "cookline" || p.id === "fridge"), `${name} lacks a kitchen`);
    assert.ok(guests({ ...s, rooms: [r] }, puts, plan).some((g) => g.always && on(r.floor, g.x, g.y)), `${name} has nobody behind the counter`);
  });
});
test("nothing stands above another thing of the same height in a food stall", { skip }, async () => {
  const pieces = await list();
  for (const [city, plan] of await both()) for (const s of plan.stories) s.rooms.filter(serves).forEach((r) => {
    const puts = fill(r, s.floor, pieces, 5).filter((p) => p.id.startsWith("counter_"));
    puts.forEach((p, k) => puts.slice(k + 1).forEach((o) => assert.ok(Math.hypot(p.x - o.x, p.y - o.y) > 1.7, `${city}, ${r.name}`)));
  });
});
test("a hall without food has no eating hall", { skip }, async () => {
  for (const [, plan] of await both()) for (const s of plan.stories) if (s.level !== 1) assert.equal(away(s, 0, 0), 99);
});
