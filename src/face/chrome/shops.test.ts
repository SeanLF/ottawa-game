import assert from "node:assert/strict";
import { test } from "node:test";
import { finder, type Row } from "./finder.ts";
import { STALLED } from "./rooms.ts";
import { atStalls, withShops } from "./shops.ts";

const room = (name: string, group: string, x: number, y: number) => ({ name, group, at: [x, y] });
const plan = {
  outline: [
    [
      [0, 0],
      [200, 0],
      [200, 100],
      [0, 100],
    ],
  ],
  stories: [
    { level: 0, rooms: [room("", "toilets", 20, 20), room("Old Unit", "empty", 30, 30)] },
    { level: 1, rooms: [room("Apple Store", "tech", 150, 50), room("Tim Hortons", "food", 40, 60)] },
  ],
} as unknown as Parameters<typeof withShops>[1];
const rows: Row[] = [
  ["Apple", "", "shop", -9000, 0, 0],
  ["Apple Rideau", "", "shop", 120, 50, 0],
  ["Apple Barrel", "", "food", 60, -20, 0],
  ["The Inn", "", "hotel", 50, 50, 0],
  ["Apple Hill", "", "area", 4000, 0, 3],
  ["Tim Hortons", "", "food", 205, 50, 0],
];
const city = finder(withShops(rows, plan)),
  names = (text: string, from: Parameters<typeof city.search>[1]) =>
    city
      .search(text, from)
      .flat()
      .map((f) => [f.name, f.level]);
test("the plan of the shopping centre replaces the list's own shops inside it, and nothing else", () => {
  assert.deepEqual(
    withShops(rows, plan).map(([name]) => name),
    ["Apple", "Apple Barrel", "The Inn", "Apple Hill", "Tim Hortons", "Toilets", "Apple Store", "Tim Hortons"],
  );
});
test("inside the building its own shops come first, with their level", () => {
  assert.deepEqual(names("apple", { x: 100, y: 50, indoors: true })[0], ["Apple Store", 1]);
  assert.deepEqual(names("tim hortons", { x: 199, y: 50, indoors: true })[0], ["Tim Hortons", 1]);
  assert.deepEqual(names("washroom", { x: 100, y: 50, indoors: true })[0], ["Toilets", 0]);
});
test("inside, the building itself still goes before a shop named after it", () => {
  const own = finder([
    ["Rideau Centre", "", "landmark", 10, 10, 4, null, 0],
    ["Rideau Centre Security", "", "place", 12, 10, 0, null, 1],
  ]);
  assert.equal(own.search("rideau centre", { x: 12, y: 12, indoors: true }).flat()[0].name, "Rideau Centre");
});
test("outside, a shop close by goes before one of the same name far away", () => {
  assert.deepEqual(
    names("apple", { x: 210, y: -20 })
      .filter(([name]) => name !== "Apple Hill")
      .map(([name]) => name),
    ["Apple Store", "Apple Barrel", "Apple"],
  );
  assert.equal(names("apple", { x: -8900, y: 0 })[0][0], "Apple");
});
test("a landmark goes before a small place next to him that begins with the same word", () => {
  const near = finder([
    ["Parliament Hill", "", "landmark", 700, 0, 4],
    ["Parliament Pub", "", "food", 20, 0, 0],
  ]);
  assert.equal(near.search("parliament", { x: 0, y: 0 }).flat()[0].name, "Parliament Hill");
});
test("an area keeps its place before small shops that begin with its name", () => {
  const near = finder([
    ["Hull", "", "area", 3000, 0, 4],
    ["Hull Pizza", "", "food", 20, 0, 0],
  ]);
  assert.equal(near.search("hull", { x: 0, y: 0 }).flat()[0].name, "Hull");
});
test("a shop of the market building is found at its stall, and its namesake elsewhere stays there", () => {
  const [stall] = STALLED,
    [name, , , x, y, , , , room] = stall,
    list: Row[] = [
      [name, "", "food", x + 50, y, 0],
      [name, "", "food", x + 900, y, 0],
      [name, "", "area", x, y, 3],
      ["Another", "", "food", x, y, 0],
    ],
    [here, ...others] = atStalls(list, STALLED);
  assert.deepEqual([here[2], here[3], here[4], here[8]], ["food", x, y, room]);
  assert.deepEqual(others, list.slice(1));
  assert.equal(finder([here]).search(name, { x, y, style: "today" }).flat()[0].room, room?.id);
  assert.deepEqual(finder([here]).search(name, { x, y, style: "old" }).flat(), []);
});
