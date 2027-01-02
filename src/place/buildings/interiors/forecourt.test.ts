import assert from "node:assert/strict";
import { test } from "node:test";
import { doorsOf, placed } from "./blueprint.ts";
import { pavedAt } from "./entrance-ramps.ts";
import { HALLS } from "./halls.ts";

const NEAR = 1e-6,
  STEP = 0.02,
  STEEP = 0.45,
  BODY = 0.35,
  KERB = 4;
for (const h of HALLS) {
  const court = h.forecourt;
  if (!court) continue;
  const {
      floor: [x0, y0, x1, y1],
      slopes,
      carpet: { half, from, to },
      stand,
    } = court,
    doors = doorsOf(h).filter((d) => d.turn === 90),
    staff = [stand.at, ...h.fronts.map((p) => p.at)];
  test(`${h.name}: the slopes begin level with the floor before the door, and nobody meets a step or a steep one`, () => {
    for (const s of slopes)
      for (let k = 0; k < 10; k += 1) {
        const [a, b, c, d] = s.box,
          u = (k + 0.5) / 10,
          [on, off] =
            s.down === "front"
              ? [
                  [a + (c - a) * u, d + NEAR],
                  [a + (c - a) * u, d - NEAR],
                ]
              : [
                  [a - NEAR, b + (d - b) * u],
                  [a + NEAR, b + (d - b) * u],
                ],
          long = s.down === "front" ? d - b : c - a;
        assert.equal(pavedAt(court, on[0], on[1]), 0);
        assert.ok(Math.abs(pavedAt(court, off[0], off[1]) ?? 1) < STEP);
        assert.ok(Math.max(...s.falls) / long < STEEP);
      }
    assert.equal(pavedAt(court, (x0 + x1) / 2, y1 + 1), null);
    assert.equal(pavedAt(court, x0 - 1, (y0 + y1) / 2), null);
  });
  test(`${h.name}: the valet offers to take a car under the porch and in the lane before it, never at the lights on the street`, () => {
    for (const [a, b, c, d] of court.arrives)
      assert.ok(a < c && b < d && b > y0 && b - to > KERB, `${[a, b, c, d]} is too near to the street`);
    const [x, y] = placed(h).own(court.back[0], court.back[1]);
    assert.ok(
      court.arrives.some(([a, b, c, d]) => x > a && x < c && y > b && y < d),
      "where he brings it back to is no place to hand it over",
    );
  });
  test(`${h.name}: the carpet runs from the door to the kerb, as wide as the door at most, and between the pillars`, () => {
    assert.ok(half <= h.door.open && from > -0.1 && to < y0);
    for (const [a, b, c, d] of h.under?.piers ?? [])
      assert.ok(a > half || c < -half || d < to || b > from, `a pillar at ${a}`);
  });
  test(`${h.name}: who works before the door stands neither in a doorway nor on the carpet nor in the wall`, () => {
    for (const [x, y] of staff) {
      assert.ok(Math.abs(x) > half + BODY && y < -BODY, `${x} ${y}`);
      for (const d of doors) assert.ok(Math.abs(x - d.at[0]) > d.open, `${x} is before the door at ${d.at}`);
    }
  });
}
