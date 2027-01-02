import assert from "node:assert/strict";
import { test } from "node:test";
import { reach, zoomAt } from "./map-zoom.ts";

const drive = (r: ReturnType<typeof reach>, speed: number, seconds: number, from: { x: number; zoom: number }) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    from.x += speed / 60;
    from.zoom = r.step(1 / 60, from.x, 0, from.zoom) ?? from.zoom;
  }
  return from.zoom;
};
test("the small map looks further the faster he goes, and comes close again when he stops", () => {
  const r = reach(),
    at = { x: 0, zoom: 14.8 },
    stands = drive(r, 0, 10, at),
    rides = drive(r, 7, 12, at),
    flies = drive(r, 60, 12, at),
    again = drive(r, 0, 20, at);
  assert.ok(stands > rides + 0.8 && rides > flies + 1, `${stands} ${rides} ${flies}`);
  assert.ok(Math.abs(again - stands) < 0.4);
  assert.ok(zoomAt(500) >= 13);
});
test("what he zooms himself stays", () => {
  const r = reach(),
    at = { x: 0, zoom: 16.6 },
    plain = drive(r, 0, 5, at);
  at.zoom -= 1;
  assert.ok(Math.abs(drive(r, 0, 10, at) - (plain - 1)) < 0.2);
});
test("a jump across the city is not speed, and the large map does not count as his own zoom", () => {
  const r = reach(),
    at = { x: 0, zoom: 16.6 },
    before = drive(r, 0, 5, at);
  at.x += 4000;
  assert.ok(Math.abs(drive(r, 0, 1, at) - before) < 0.05);
  r.rest();
  at.zoom = 12;
  assert.ok(Math.abs(drive(r, 0, 20, at) - before) < 0.2);
});
test("where a game is close round him the small map looks closer, and still wider when he drives", () => {
  assert.ok(zoomAt(0, true) > zoomAt(0) + 1);
  assert.ok(zoomAt(15, true) < zoomAt(0, true) - 1);
});
