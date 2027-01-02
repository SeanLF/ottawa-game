import assert from "node:assert/strict";
import { test } from "node:test";
import { airTrip, ambleTrip, away, directLine, roomTrip, tripBase, tripFrame } from "./trip.ts";

const from = { x: 0, y: 0, lift: 2, look: 0, tilt: 0 };
const to = { x: 16, y: 0, lift: 0 };

test("an open-air trip eases its first quarter and passes above the obstacle", () => {
  const base = tripBase(from, to, Math.PI / 2, null);
  const trip = airTrip(base, 16, 4, false);
  assert.equal(trip.long, 0.6499999999999999);
  assert.equal(trip.arc, 9);
  const part = tripFrame(trip, 0, trip.long / 4);
  assert.equal(part.t, 0.25);
  assert.deepEqual(part.position, { x: 1, y: 0, lift: 1.875 + Math.sin(Math.PI / 16) * 9 });
  assert.deepEqual(part.sight, { look: Math.PI / 32, tilt: 0.0075 });
  assert.equal(part.velocity, null);
  assert.equal(airTrip(base, 16, 4, true).arc, 0);
});

test("a wall dash travels linearly with constant velocity and leaves the view alone", () => {
  const trip = { ...tripBase(from, to, null, null), long: 1, firm: true as const };
  const part = tripFrame(trip, Math.PI / 2, 0.25);
  assert.deepEqual(part.position, { x: 4, y: 0, lift: 1.5 });
  assert.deepEqual(part.velocity, { vx: 16, vy: 0 });
  assert.equal(part.sight, null);
  assert.ok(Math.abs(part.face! - (Math.PI / 2) * Math.exp(-2)) < 1e-12);
  assert.equal(tripFrame({ ...trip, t: 0.9 }, 0, 0.25).t, 1);
});

test("door approaches and room crossings have their own durations and heights", () => {
  const start = { ...from, lift: 0 },
    base = tripBase(start, { x: 10, y: 0, lift: 0 }, 0, null);
  assert.ok(Math.abs(ambleTrip(base).long - 3.2411764705882353) < 1e-12);
  const room = roomTrip(base, 10, 12);
  assert.equal(room.long, 1.25);
  assert.equal(room.z0, 10);
  assert.equal(room.z1, 12);
  assert.equal(roomTrip({ ...base, x: 40 }, 10, 12).long, 2.4);
});

test("fast travel makes him absent to vehicles, shots and bites until he stands", () => {
  assert.equal(away(true, false, 0), true);
  assert.equal(away(false, false, 0), false);
  assert.equal(away(false, true, 0), true);
  assert.equal(away(false, false, 4), true);
});

test("the straight line is used only when it crosses no wall and no open water", () => {
  assert.equal(directLine(true, false, false), true);
  assert.equal(directLine(true, true, false), false);
  assert.equal(directLine(true, false, true), false);
  assert.equal(directLine(false, false, false), false);
});
