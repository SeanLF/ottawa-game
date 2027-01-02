import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlace, type Streets, shielded, solemn, wayOut } from "./protected-places.ts";

const site: Streets = {
  walks: [
    [0, 0, 1, 0, 0, -300, 360, -300],
    [2, 2, 3, 0, 0, -290, 360, -290],
  ],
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
  assert.equal(
    choosePlace(site, from, [120, 220], [], () => false),
    null,
  );
});
test("round the memorial and on the Hill passers-by are safe, and only beside the Tomb there is no game", () => {
  assert.ok(shielded({ x: 244, y: 374 }) && !shielded({ x: 246, y: 374 }));
  assert.ok(shielded({ x: -245, y: 650 }) && !solemn({ x: -245, y: 650 }));
  assert.ok(shielded({ x: 160, y: 264 }) && !solemn({ x: 160, y: 264 }));
  assert.ok(solemn({ x: 95, y: 374 }) && solemn({ x: 130, y: 374 }));
});
test("from beside the Tomb the way out leads to a street", () => {
  const open = () => true,
    never = () => false,
    line = [-400, 374, 700, 374],
    town: Streets = {
      walks: [[0, 0, 1, 0, ...line]],
      names: [["Elgin Street", line]],
      built: open,
      free: open,
      water: never,
      highway: never,
    };
  const at = wayOut(town, { x: 95, y: 374 });
  assert.ok(at && !solemn(at) && at.name === "Elgin Street");
  assert.equal(wayOut({ ...town, walks: [] }, { x: 95, y: 374 }), null);
});
