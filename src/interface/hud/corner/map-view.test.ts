import assert from "node:assert/strict";
import { test } from "node:test";
import { spotOf } from "./map-coordinates.ts";
import { lens } from "./map-view.ts";

const HOME: [number, number] = [-75.6967, 45.4207],
  made = (clock = () => 0) => lens({ ...spotOf(...HOME), zoom: 15.5, wide: 124, high: 104 }, clock);
test("it glides to a place and stops exactly there", () => {
  let now = 0;
  const l = made(() => now),
    to: [number, number] = [-75.69, 45.425];
  l.easeTo({ center: to, zoom: 18, duration: 700 });
  assert.ok(l.isMoving() && l.isZooming());
  now = 350;
  l.tick();
  assert.ok(l.getZoom() > 15.5 && l.getZoom() < 18);
  now = 700;
  l.tick();
  const { x, y } = l.project(to);
  assert.ok(!l.isMoving() && l.getZoom() === 18 && Math.hypot(x - 62, y - 52) < 1e-4);
});
test("two fingers keep the place between them where it is", () => {
  const l = made(),
    at = { x: 90, y: 20 },
    before = l.project(HOME);
  l.pinch(1.7, at);
  const after = l.project(HOME);
  assert.ok(Math.abs(after.x - at.x - (before.x - at.x) * 1.7) < 1e-4);
  assert.ok(Math.abs(after.y - at.y - (before.y - at.y) * 1.7) < 1e-4);
});
test("the zoom stays between the ends of the large map's", () => {
  const l = made();
  l.pinch(1e9, { x: 0, y: 0 });
  assert.equal(l.getZoom(), 20);
  l.jumpTo({ zoom: 2 });
  assert.equal(l.getZoom(), 11);
});
