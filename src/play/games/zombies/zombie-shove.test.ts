import assert from "node:assert/strict";
import { test } from "node:test";
import { passes } from "../../player/wall-clearance.ts";
import { shoved } from "./zombie-shove.ts";

const FAR = 0.6,
  open = () => false,
  streets = [0, 0.3, 0.6, 1.1, 2.4, 4].map((lean) => ({
    lean,
    wall: (x: number, y: number) => -x * Math.sin(lean) + y * Math.cos(lean) < 0,
  }));
const gap = (lean: number, x: number, y: number) => -x * Math.sin(lean) + y * Math.cos(lean);
test("on an open street a bite pushes him straight away from the zombie", () =>
  assert.equal(shoved(open, 0, 0, 1.3, FAR), 1.3));
test("a bite never brings him nearer to a wall than a step may, whichever way the street runs", () => {
  for (const { lean, wall } of streets)
    for (const off of [0.52, 0.8, 1.2])
      for (let away = 0; away < 6.28; away += 0.3) {
        const x = -Math.sin(lean) * off,
          y = Math.cos(lean) * off,
          way = shoved(wall, x, y, away, FAR);
        if (way === null) continue;
        const a = x + Math.cos(way) * FAR,
          b = y + Math.sin(way) * FAR;
        assert.ok(
          gap(lean, a, b) > Math.min(off, 0.34),
          `street ${lean}, ${off} m from the wall, away ${away.toFixed(1)}: ends ${gap(lean, a, b).toFixed(2)} m from it`,
        );
        assert.ok(
          [0, 1.57, 3.14, 4.71].some((q) => passes(wall, a, b, a + Math.cos(q) * 0.05, b + Math.sin(q) * 0.05)),
        );
      }
});
test("pushed straight at a wall he slides along it, and is not left without a push", () => {
  for (const { lean, wall } of streets) {
    const way = shoved(wall, -Math.sin(lean) * 0.75, Math.cos(lean) * 0.75, lean - Math.PI / 2, FAR);
    assert.ok(way !== null && Math.sin(way - lean) > -0.45, `street ${lean}`);
  }
});
test("with walls all round nothing pushes him", () =>
  assert.equal(
    shoved((x, y) => Math.hypot(x, y) > 0.3, 0, 0, 0, FAR),
    null,
  ));
