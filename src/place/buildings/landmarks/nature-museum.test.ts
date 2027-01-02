import assert from "node:assert/strict";
import { test } from "node:test";
import { type Blueprint, placed } from "../interiors/blueprint.ts";
import hall from "../interiors/halls/nature.json" with { type: "json" };
import { frameOf } from "./classical-parts.ts";
import { sheet } from "./mesh-sheet.ts";
import place from "./nature-museum.json" with { type: "json" };
import { nature, queens } from "./nature-museum.ts";

const drawn = (fine: boolean) => {
  const s = sheet(place.middle[0], place.middle[1]);
  nature(s, 0, 0, fine);
  queens(s, 0, 0, fine);
  return s.heap;
};
test("no face of the museum is wound against its normal, and from far it is light", () => {
  for (const fine of [true, false]) {
    const { at, up, index } = drawn(fine).solid;
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((e) => at[index[k + q] * 3 + e])),
        u = b.map((v, q) => v - a[q]),
        w = c.map((v, q) => v - a[q]),
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (Math.hypot(...n) > 1e-6)
        assert.ok(
          n[0] * up[index[k] * 3] + n[1] * up[index[k] * 3 + 1] + n[2] * up[index[k] * 3 + 2] > 0,
          `face ${k / 3}, fine ${fine}`,
        );
    }
    assert.ok(index.length / 3 < (fine ? 30000 : 4000), `${index.length / 3} triangles`);
  }
});
test("the doors in the front stand before the doors of the hall, at the height of its floor", () => {
  const frame = frameOf(place.turn, place.middle as [number, number]),
    { own } = placed(hall as unknown as Blueprint),
    doors = [
      { x: 0, open: hall.door.open, high: hall.door.high },
      ...hall.gates.map((d) => ({ x: d.at[0], open: d.open, high: d.high })),
    ];
  assert.equal(place.entrance.doors.length, doors.length);
  for (const [u, half, high] of place.entrance.doors) {
    const [x, y] = own(...(frame.place([u, 27]).slice(0, 2) as [number, number]));
    assert.ok(Math.abs(y) < 0.05, `the front is ${y.toFixed(2)} m from the front of the hall`);
    assert.ok(
      doors.some((d) => Math.abs(d.x - x) < 0.05 && d.open === half && d.high === high),
      `no door of the hall at ${x.toFixed(2)}`,
    );
  }
  assert.ok(Math.abs(place.ground + place.floor - hall.street) < 0.02);
});
