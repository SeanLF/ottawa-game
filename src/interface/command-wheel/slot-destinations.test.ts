import assert from "node:assert/strict";
import { test } from "node:test";
import decorated from "../../life/traffic/decorated-cars.json" with { type: "json" };
import { BERTHS } from "../../place/buildings/emergency-stations/stations.ts";
import { placeOf } from "./slot-destinations.ts";
import { all, pages } from "./slots.ts";

const HOME = { x: -152, y: 333 };

test("everything in the inventory leads to a place, roams the streets with none, or is his already", () => {
  for (const { slots, carried } of pages)
    for (const s of carried ? slots : []) {
      const at = placeOf(s, HOME, "today");
      if (s.found) assert.equal(at === null, s.roams !== undefined, s.id);
      else assert.deepEqual([at, s.roams], [null, undefined], s.id);
    }
});
test("a vehicle that stands somewhere leads to the nearest one", () => {
  const engines = BERTHS.filter((b) => b.car.model === "firetruck");
  for (const from of engines) assert.deepEqual(placeOf(all.get("firetruck")!, from, "today"), [from.x, from.y]);
  assert.deepEqual(placeOf(all.get("cruiser")!, { x: 408, y: 2624 }, "today"), [408.8, 2624.5]);
});
test("the decorated car leads into the part of town that it keeps to, and only in its city", () => {
  const [west, south, east, north] = decorated.box,
    [x, y] = placeOf(all.get("decorated")!, HOME, "today")!;
  assert.ok(x > west && x < east && y > south && y < north);
  assert.equal(placeOf(all.get("decorated")!, HOME, "old"), null);
});
