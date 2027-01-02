import assert from "node:assert/strict";
import { test } from "node:test";
import { aside, covers, drawing } from "./drawing.ts";
import type { Plan, Room, Story } from "./plan.ts";

const room = (more: Partial<Room>): Room => ({
  name: "Shoe shop",
  kind: "shoes",
  group: "clothes",
  area: 40,
  at: [2, 2],
  floor: [
    {
      outer: [
        [0, 0],
        [4, 0],
        [4, 4],
        [0, 4],
      ],
      holes: [],
    },
  ],
  solid: [],
  glass: [],
  front: [],
  door: null,
  shut: false,
  ...more,
});
const story = (level: number, rooms: Room[]): Story => ({
  level,
  floor: level * 4,
  ceiling: level * 4 + 3,
  plates: [
    {
      outer: [
        [0, 0],
        [30, 0],
        [30, 20],
        [0, 20],
      ],
      holes: [],
    },
  ],
  over: [],
  holes: [],
  walls: [],
  rails: [],
  rooms,
  ways: [],
});
const plan: Plan = {
  name: "Mall",
  half: 1.1,
  outline: [
    [
      [0, 0],
      [30, 0],
      [30, 20],
      [0, 20],
    ],
  ],
  look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  doors: [{ at: [10, 0], out: [0, -1], level: 0, street: 0, to: "Main Street", half: 3, run: 2 }],
  ramps: [{ levels: [0, 1], low: [5, 10], high: [13, 10] }],
  stories: [
    story(0, [
      room({}),
      room({ name: "Store room", group: "back", shut: true }),
      room({ name: "", group: "toilets", shut: true }),
    ]),
    story(1, [room({ name: "Books" })]),
  ],
};
const on = (level: number, part: string) =>
  drawing(plan, (x, y) => [x, y]).features.filter((f) => f.properties.level === level && f.properties.part === part);

test("each level shows its own rooms and names, and no closed room by name", () => {
  assert.deepEqual(
    on(0, "name").map((f) => f.properties.name),
    ["Shoe shop", "Washrooms"],
  );
  assert.deepEqual(
    on(1, "name").map((f) => f.properties.name),
    ["Books"],
  );
  assert.equal(on(0, "room").length, 3);
});
test("an escalator is drawn on both levels it joins, a door on its own", () => {
  assert.deepEqual([on(0, "stairs").length, on(1, "stairs").length], [1, 1]);
  assert.deepEqual([on(0, "door").length, on(1, "door").length], [1, 0]);
});
test("every outline is closed, or the map leaves it out", () => {
  for (const { geometry: g } of drawing(plan, (x, y) => [x, y]).features)
    for (const r of g.type === "Polygon" ? g.coordinates : g.type === "MultiPolygon" ? g.coordinates.flat() : [])
      assert.deepEqual(r[0], r.at(-1));
});
test("a spot is in the building or not", () => {
  assert.equal(covers(plan, 15, 10), true);
  assert.equal(covers(plan, 31, 10), false);
});
test("whoever asks for a floor that is not where he looks is shown the nearest room of it", () => {
  assert.equal(aside(plan, 0, 15, 10), null);
  assert.deepEqual(aside(plan, 0, 60, 10), [2, 2]);
  assert.equal(aside(plan, 7, 60, 10), null);
});
