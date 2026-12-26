import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlace, protectedPlace, type Streets } from "./places.ts";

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
