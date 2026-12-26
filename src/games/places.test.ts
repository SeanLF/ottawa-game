import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlace, protectedPlace, type Streets, wayOut } from "./places.ts";

const site: Streets = {
  walks: [[0, 0, 1, 0, 0, -300, 360, -300], [2, 2, 3, 0, 0, -290, 360, -290]],
  names: [["Somerset Street", [0, -300, 360, -300]]],
  built: (x) => x < 240,
  free: (x) => x >= 170,
  water: (x) => x === 204,
  highway: (x) => x >= 180 && x < 204,
};
test("uses named pedestrian ground within the band, avoiding visited sites", () => {
  const from = { x: 0, y: -300 };
  assert.deepEqual(choosePlace(site, from, [120, 220]), { x: 216, y: -300, name: "Somerset Street" });
  assert.equal(choosePlace(site, from, [120, 220], [{ x: 216, y: -300 }]), null);
  assert.equal(choosePlace(site, from, [120, 220], [], () => false), null);
});
test("the memorial and the whole Hill are excluded", () => {
  assert.ok(protectedPlace({ x: 244, y: 374 }));
  assert.ok(protectedPlace({ x: -245, y: 650 }));
  assert.ok(!protectedPlace({ x: 246, y: 374 }));
  assert.equal(choosePlace({ ...site, walks: [[0, 0, 1, 0, 0, 374, 240, 374]], names: [["Elgin Street", [0, 374, 240, 374]]] }, { x: 0, y: 374 }, [120, 220]), null);
});
test("from the memorial and from the Hill the way out leads to a street outside", () => {
  const open = () => true, never = () => false, line = [-400, 264, 700, 264], town: Streets = { walks: [[0, 0, 1, 0, ...line]], names: [["Sparks Street", line]], built: open, free: open, water: never, highway: never };
  for (const from of [{ x: 160, y: 264 }, { x: -125, y: 500 }]) {
    assert.ok(protectedPlace(from));
    const at = wayOut(town, from);
    assert.ok(at && !protectedPlace(at) && at.name === "Sparks Street");
  }
  assert.equal(wayOut({ ...town, walks: [] }, { x: 160, y: 264 }), null);
});
