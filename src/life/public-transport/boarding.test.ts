import assert from "node:assert/strict";
import { test } from "node:test";
import type { Aboard, Seat } from "../../place/street/sitting/seat-registry.ts";
import { alights, landing, twice } from "../../place/street/sitting/sit-poses.ts";
import { type Car, placed } from "../../place/street/sitting/vehicle-seating.ts";
import { berthIn, besides, type Carrier, his, said, seatOn, settled } from "./boarding.ts";
import type { Section } from "./coach.ts";
import { seatsOf, taken } from "./seats.ts";

const section: Section = {
  id: "citybus",
  front: 2.6,
  rear: -9.65,
  axles: [0, -6.55],
  doors: [1.42, -4.2],
  room: [2.1, -9.2],
};
const bus = (load: number, more: Partial<Carrier> = {}): Carrier & { car: Car } => {
  const car: Car = { x: 100, y: 50, z: 70, dx: 0, dy: 1, rise: 0, v: 0 };
  return {
    car,
    id: car,
    what: "bus",
    goes: () => true,
    part: () => car,
    tells: (on) => {
      on.open = true;
      on.next = "Next stop: Bank";
    },
    parts: [{ section, nose: true }],
    side: -1,
    road: 0,
    seed: 0.37,
    load,
    ...more,
  };
};
test("beside an open door he is offered a free seat at a window, beside the bus he is offered none", () => {
  const b = bus(0.5),
    seat = seatOn(b, 102, 51.4);
  assert.ok(seat?.on && !seat.on.stands);
  assert.ok(Math.abs(seat.x - 100) > 0.7 && Math.abs(seat.x - 100) < 1.2);
  assert.ok(Math.abs(seat.on.step.x - 101.6) < 1e-9 && Math.abs(seat.on.step.y - 51.42) < 1e-9);
  assert.equal(seatOn(b, 98, 51.4), null);
  assert.equal(seatOn(b, 110, 51.4), null);
});
test("he is offered a ride all along the kerb side, from the pavement to the shelter, not from the road", () => {
  const { car } = bus(0.5),
    at = (px: number, py: number): boolean => besides({ ...car, front: 2.6, rear: -9.65 }, -1, px, py);
  for (const px of [101.6, 103, 105, 107])
    for (const py of [39, 45, 52]) assert.ok(at(px, py) && seatOn(bus(0.5), px, py));
  assert.deepEqual([at(98, 50), at(109, 50), at(103, 60)], [false, false, false]);
});
test("whatever brings a seat along is what he rides on", () => {
  const seat: Seat = { x: 0, y: 0, z: 0, face: 0 },
    on = seatOn(bus(0.5), 102, 51.4)?.on as Aboard;
  placed(seat, on, bus(0.5).car, { x: 0.7, z: 1, stepX: 1.6, stepZ: 1, floor: 0.8, road: 0, turn: 0 }, Infinity);
  assert.equal(seat.on, on);
});
test("nobody sits where he sits, and in a full bus he stands opposite the door and looks out", () => {
  for (const load of [0.1, 0.4, 0.7, 0.9]) {
    const { kept } = berthIn({ section, nose: true }, bus(load), 1.42);
    if (kept >= 0) assert.ok(taken(seatsOf(section, true)[kept], 0.37) >= load);
  }
  const { kept, berth } = berthIn({ section, nose: true }, bus(1.01), 1.42);
  assert.deepEqual([kept, berth.turn], [-1, 1]);
  assert.ok(berth.x > 0 && berth.stepX < 0);
});
test("the seat goes where the bus goes, and the ride ends when the bus does", () => {
  let runs = true;
  const b = bus(0.5, { goes: () => runs }),
    seat = seatOn(b, 102, 51.4);
  assert.ok(seat?.on);
  const { x, y } = seat;
  b.car.y += 7;
  seat.on.goes(1 / 60);
  assert.ok(Math.abs(seat.x - x) < 1e-9 && Math.abs(seat.y - y - 7) < 1e-9);
  assert.equal(his.id, b.id);
  settled();
  assert.equal(his.id, b.id);
  runs = false;
  seat.on.goes(1 / 60);
  settled();
  assert.deepEqual([seat.on.gone, his.id], [true, null]);
});
test("he gets off to the kerb, nowhere in a tunnel, and while it drives only when asked twice", () => {
  const on = seatOn(bus(0.5), 102, 51.4)?.on;
  assert.ok(on);
  assert.deepEqual(
    landing(on, () => true)?.map((v) => +v.toFixed(2)),
    [101.8, 51.42],
  );
  assert.equal(
    landing(on, () => false),
    null,
  );
  assert.ok(alights(on, () => false).every(Number.isFinite));
  assert.deepEqual([twice(-Infinity, 10), twice(9, 10), twice(2, 10)], [false, true, false]);
});
test("a stop is said as one says it", () =>
  assert.deepEqual(
    [
      "SOMERSET W / KING EDWARD",
      "KING EDWARD / ST-PATRICK",
      "Tunney's Pasture",
      "MONTRÉAL / MONTGOMERY",
      "TD PLACE",
    ].map(said),
    ["Somerset W / King Edward", "King Edward / St-Patrick", "Tunney's Pasture", "Montréal / Montgomery", "TD Place"],
  ));
