import assert from "node:assert/strict";
import { test } from "node:test";
import { turfOf } from "./grass-coverage.ts";

const FINE = 255 / 32,
  open = () => new Uint8Array(16).fill(80),
  even = (red: number) => new Uint8Array(64).fill(red),
  flat = (red: number) => new Uint8Array(16).fill(red),
  metres = (m: number, per: number) => Math.round((m / per + 0.50196) * 255);

test("no grass on a paved square, though the map of ways calls it open ground", () => {
  assert.ok(turfOf(open(), flat(255), even(0), FINE).every((room) => room === 0));
});
test("the sidewalk of Today is lawn in Solarpunk where it runs beside the lane", () => {
  assert.ok(turfOf(open(), flat(255), even(metres(-1, FINE)), FINE).every((room) => room > 30));
});
test("grass keeps its distance from the edge of the paving and never gets more room than before", () => {
  assert.ok(turfOf(open(), flat(metres(-0.5, 3.984375)), even(0), FINE).every((room) => Math.abs(room - 8) <= 1));
  assert.ok(turfOf(open().fill(3), flat(0), even(0), FINE).every((room) => room === 3));
});
