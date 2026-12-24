import assert from "node:assert/strict";
import { test } from "node:test";
import { faults } from "./answers.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318", up = await fetch(`${CITY}/frame`).then((r) => r.ok, () => false), skip = up ? false : "the data server is away";
const tiles = ["0/0", "-3/4", "-7/8", "1/3", "2/4"].map((t) => `/tile/${t}`);
const ask = async (path: string): Promise<unknown> => (await fetch(CITY + path)).json();
for (const path of [...tiles, "/drives", "/walks", "/names", "/bridges", "/weather", "/indoor", "/faces", "/kinds", "/frame", "/buses", "/live", "/models/rides/transit.json", "/models/kit/furniture.json", "/models/far/index-4.json", "/models/folk/seats.json", "/models/index.json", "/models/rides/index.json", "/models/rides/machines.json", "/models/folk/index.json", "/models/folk/riders.json", "/models/shop/index.json", "/models/addresses.json"]) {
  test(`the city answers ${path} as the page expects`, { skip }, async () => { assert.deepEqual(faults(path, await ask(path)), []); });
}
const cut = (code: string, bytes: number): string => Buffer.from(code, "base64").subarray(bytes).toString("base64");
test("a block with a lost wall row, a foreign owner or a short grid is refused", { skip }, async () => {
  const good = await ask(tiles[0]) as Record<string, string> & { own: number[] };
  for (const [name, spoiled] of Object.entries({
    "half a wall": { walls: cut(good.walls, 4) }, "one wall fewer": { walls: cut(good.walls, 32) }, "one building fewer": { own: good.own.slice(1) },
    "short ground": { ground: cut(good.ground, 4) }, "short grid of solid cells": { solid: cut(good.solid, 1) }, "no roofs at all": { roofs: undefined }, "paint cut in half": { marks: btoa("\x01\0\x0c\0\0\0\0\0\x04\0\0\0") },
  })) assert.ok(faults(tiles[0], { ...good, ...spoiled })?.length, name);
});
test("a road to a crossing that does not exist is refused", () => {
  assert.deepEqual(faults("/drives", { ways: [[0, 7, 1, 1, 3, 50, 1, 0, 0, 0, 0, 5, 5]], trim: [0, 0], lights: [] }), ["a way ends at a crossing that does not exist"]);
});
test("a stop line on a way or a light that does not exist is refused", () => {
  const net = { ways: [[0, 1, 1, 1, 3, 50, 1, 0, 0, 0, 0, 5, 5]], trim: [0, 0], lights: [] };
  assert.deepEqual(faults("/drives", { ...net, stops: [[0, 1, -1, 4]] }), []);
  assert.deepEqual(faults("/drives", { ...net, stops: [[0, 1, 0, 4]] }), ["a stop line belongs to no way or no light"]);
  assert.deepEqual(faults("/drives", { ...net, stops: [[3, 1, -1, 4]] }), ["a stop line belongs to no way or no light"]);
});
test("an answer nobody described is let through", () => { assert.equal(faults("/elsewhere", {}), null); });
