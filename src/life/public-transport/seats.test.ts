import assert from "node:assert/strict";
import { test } from "node:test";
import { hash2 } from "../../base/core/hash-noise.ts";
import { CLEAR, polesOf, seatsOf, standsOf, taken } from "./seats.ts";

const bus = { room: [2.1, -9.2] as [number, number], doors: [1.42, -4.2] };
test("a bus has a full cabin of seats, none in a doorway or in the cab", () => {
  const seats = seatsOf(bus, true);
  assert.ok(seats.length >= 28 && seats.length <= 44, `${seats.length}`);
  for (const s of seats) {
    assert.ok(bus.doors.every((d) => Math.abs(s.z - d) >= CLEAR));
    assert.ok(s.z < 0.6 && s.z > -9.2);
  }
});
test("whoever stands has a pole within reach and is inside the bus", () => {
  const hand: [number, number] = [-0.25, 0.24],
    poles = polesOf(bus);
  for (const s of standsOf(bus, hand)) {
    const x = s.x + hand[0] * Math.cos(s.yaw) + hand[1] * Math.sin(s.yaw),
      z = s.z - hand[0] * Math.sin(s.yaw) + hand[1] * Math.cos(s.yaw);
    assert.ok(poles.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1e-9));
    assert.ok(Math.abs(s.x) < 0.9);
  }
});
test("a fuller bus keeps the people it had", () => {
  const on = (load: number) => seatsOf(bus, true).filter((s) => taken(s, 0.37) < load);
  assert.ok(on(0.7).length > on(0.3).length);
  for (const s of on(0.3)) assert.ok(on(0.7).some((q) => q.key.join() === s.key.join()));
});
test("chance is even", () => {
  const all = Array.from({ length: 4000 }, (_, k) => hash2((k % 63) + 0.37, Math.floor(k / 63)));
  assert.ok(Math.abs(all.reduce((a, v) => a + v, 0) / all.length - 0.5) < 0.03);
  assert.ok(all.every((v) => v >= 0 && v < 1));
});
