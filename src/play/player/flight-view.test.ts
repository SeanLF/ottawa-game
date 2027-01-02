import assert from "node:assert/strict";
import { test } from "node:test";
import { flyers } from "../flying/flight-physics.ts";
import { flightRow, flightSeat, flightView } from "./flight-view.ts";

test("the flight camera starts at its initial shot and samples speed even when time stands still", () => {
  const view = flightSeat(flightView(), { back: 100, up: 30, feels: 1 }, 40, 0, 0);
  assert.deepEqual(view.seat, { back: 4.8, up: 0.5, wide: 64 });

  const { seat } = flightSeat(view, { back: 5.5, up: 0.8, feels: 1 }, 40, 0, Math.log(2) / 4);
  assert.equal(seat.back, 5.15);
  assert.equal(seat.up, 1.075);
  assert.ok(Math.abs(seat.wide - 65.05081755885746) < 1e-12);
});

test("the flight camera pulls back when accelerating and tilts down as the player climbs", () => {
  const { seat } = flightSeat(flightView(), { back: 5.5, up: 0.8, feels: 1 }, 110, 20, Math.log(2) / 4);
  assert.ok(Math.abs(seat.back - 5.595936086748503) < 1e-12);
  assert.ok(Math.abs(seat.up - 0.475) < 1e-12);
  assert.ok(Math.abs(seat.wide - 69.61484021687126) < 1e-12);
});

test("the flight camera row follows blast, drop, jet kind, then the chosen flyer", () => {
  const blast = flightRow("arms", true, null, 0);
  assert.deepEqual([blast.back, blast.up, blast.feels], [58, 13, flyers.jet.feels]);
  const falls = flightRow("arms", false, { act: "falls" }, null);
  assert.deepEqual([falls.back, falls.up, falls.feels], [5.5, 0.8, 0.9]);
  const opens = flightRow("arms", false, { act: "opens" }, 0);
  assert.deepEqual([opens.back, opens.up, opens.feels], [13, 3, 0.2]);
  const jet = flightRow("arms", false, null, 0);
  assert.deepEqual([jet.back, jet.up, jet.feels], [46, 9, flyers.jet.feels]);
  const arms = flightRow("arms", false, null, null);
  assert.deepEqual([arms.back, arms.up, arms.feels], [flyers.arms.back, flyers.arms.up, flyers.arms.feels]);
});
