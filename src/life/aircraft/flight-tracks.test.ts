import assert from "node:assert/strict";
import { test } from "node:test";
import { ahead, hear, type Report, type Track, where } from "./flight-tracks.ts";

const jet: Report = { id: 1, kind: 0, x: 0, y: 0, z: 1000, vx: 100, vy: 0, climb: 5, turn: 0, at: 0 };
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
test("without news a plane flies on by speed and climb", () => {
  const p = ahead(jet, 10, 100);
  near(p.x, 1000, 1e-6);
  near(p.z ?? 0, 1050, 1e-6);
});
test("a turning plane follows its circle, then flies straight on", () => {
  const turning = { ...jet, turn: 0.05 },
    p = ahead(turning, 20, 100),
    r = 100 / 0.05;
  near(Math.hypot(p.x, p.y - r), r, 0.01);
  near(Math.hypot(p.vx, p.vy), 100, 1e-6);
  const q = ahead(turning, 30, 100);
  near(Math.hypot(q.x - p.x, q.y - p.y), 1000, 0.01);
});
test("news from another place moves nothing at once, and is true 12 seconds later", () => {
  let t: Track = hear(undefined, jet, 0, 100);
  const before = where(t, 15);
  t = hear(t, { ...jet, x: 1700, y: 120, z: 1090, at: 14 }, 15, 100);
  const after = where(t, 15);
  near(after.x, before.x, 1e-6);
  near(after.y, before.y, 1e-6);
  near(after.z ?? 0, before.z ?? 0, 1e-6);
  const later = where(t, 27);
  near(later.x, 1700 + 1300, 1e-6);
  near(later.y, 120, 1e-6);
});
test("between two news no step is longer than the plane could fly", () => {
  let t: Track = hear(undefined, jet, 0, 100),
    old = where(t, 0);
  for (let now = 0.1; now < 60; now += 0.1) {
    if (Math.abs(now % 15) < 0.05) t = hear(t, { ...jet, x: 100 * now + 150, y: 90, at: now - 1 }, now, 100);
    const p = where(t, now);
    assert.ok(Math.hypot(p.x - old.x, p.y - old.y) < 14, `a jump at ${now}`);
    old = p;
  }
});
test("a plane that comes down touches the ground, brakes and never sinks", () => {
  const landing = { ...jet, z: 130, vx: 70, climb: -3 };
  near(ahead(landing, 5, 100).z ?? 0, 115, 1e-6);
  assert.equal(ahead(landing, 12, 100).z, null);
  near(Math.hypot(ahead(landing, 60, 100).vx), 8, 1e-6);
  near(ahead(landing, 60, 100).x, 700 + (70 * 70 - 64) / 3.2 + 8 * (50 - 62 / 1.6), 1e-6);
});
test("older news than the last is not taken", () => {
  const t = hear(undefined, jet, 0, 100);
  assert.equal(hear(t, { ...jet, x: 500 }, 5, 100), t);
});
