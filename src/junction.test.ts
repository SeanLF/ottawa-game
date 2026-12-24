import assert from "node:assert/strict";
import { test } from "node:test";
import { apart, boxes, fits, mark, type May, type Mover, nextGate, overlaps, pick, type Road, settle, spotOn } from "./junction.ts";

const road = (a: number, b: number, at: number[], more: Partial<Road> = {}): Road => ({ ends: [a, b], lanes: [1, 1], wide: 3.4, rank: 2, up: false, at, long: Math.hypot(at[at.length - 2] - at[0], at[at.length - 1] - at[1]), ...more });
const line = (at: number[]) => { const far = [0]; for (let k = 2; k < at.length; k += 2) far.push(far[far.length - 1] + Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1])); return { at, far }; };
const car = (at: number[], s = 5): Mover => ({ path: line(at), s, v: 8, front: 2.4, rear: -2.4, wide: 1.8, wait: 0, gates: [], seen: s, z: 0, by: null });
const PLUS = [road(0, 4, [-60, 0, 0, 0]), road(4, 1, [0, 0, 60, 0]), road(2, 4, [0, -60, 0, 0]), road(4, 3, [0, 0, 0, 60])], TRIM = [0, 0, 0, 0, 9];
const free: May = { green: () => true, room: () => true, clear: () => true };
const body = (m: Mover) => Array.from({ length: 4 }, (_, k) => spotOn(m.path, m.s + m.rear + 0.6 + (m.front - m.rear - 1.2) * k / 3));
const touch = (a: Mover, b: Mover) => body(a).some(([x, y]) => body(b).some(([u, v]) => Math.hypot(x - u, y - v) < (a.wide + b.wide) / 2));
const drive = (cars: Mover[], names: string[], roads: Road[], trim: number[], may: May, seconds: number, lights: [number, number, number, number][] = []) => {
  const area = boxes(roads, trim, lights), back = new Map<string, number>();
  let most = 0, hits = 0;
  cars.forEach((m, k) => mark(m, area, { from: names[k], to: `out ${names[k]}`, rank: 2, turn: 1e9 }, back));
  for (let t = 0; t < seconds; t += 0.1) {
    settle(cars, t, may, back);
    for (const m of cars) { const g = nextGate(m), room = g ? g.a - m.s - m.front : 99; m.v = room > 0.3 ? Math.min(8, room) : 0; m.wait = m.v ? 0 : m.wait + 0.1; m.s = Math.min(m.s + m.v * 0.1, m.path.far[m.path.far.length - 1]); }
    most = Math.max(most, cars.filter((m) => m.s + m.front > 55 && m.s + m.rear < 65).length);
    cars.forEach((a, k) => cars.slice(k + 1).forEach((b) => { if (touch(a, b)) hits += 1; }));
  }
  return { most, hits, through: cars.filter((m) => m.s > 72).length };
};
const EAST = [-60, -1.7, 60, -1.7], WEST = [60, 1.7, -60, 1.7], NORTH = [1.7, -60, 1.7, 60], SOUTH = [-1.7, 60, -1.7, -60];

test("two cars whose ways cross never touch, and both get over it", () => {
  assert.deepEqual(drive([car(EAST), car(NORTH)], ["east", "north"], PLUS, TRIM, free, 40), { most: 1, hits: 0, through: 2 });
});
test("two cars that pass each other in their own lanes share the crossing", () => {
  assert.deepEqual(drive([car(EAST), car(WEST)], ["east", "west"], PLUS, TRIM, free, 30), { most: 2, hits: 0, through: 2 });
});
test("four cars that arrive together from four sides all get through", () => {
  const { through, hits } = drive([car(EAST), car(NORTH), car(WEST), car(SOUTH)], ["east", "north", "west", "south"], PLUS, TRIM, free, 60);
  assert.deepEqual([through, hits], [4, 0]);
});
test("nobody enters a crossing whose exit is full, and the street across keeps moving", () => {
  const cars = [car(EAST), car(NORTH)], may = { ...free, room: (m: Mover) => m !== cars[0] };
  assert.equal(drive(cars, ["east", "north"], PLUS, TRIM, may, 40).through, 1);
  assert.ok(cars[0].s + cars[0].front < cars[0].gates[0].edge);
});
test("a red light holds a car, and a car that turns right may go after it has stopped", () => {
  const right = [-60, -1.7, -6, -1.7, -3, -3, -1.7, -6, -1.7, -70], red = { ...free, green: () => false };
  assert.equal(drive([car(EAST)], ["east"], PLUS, TRIM, red, 40, [[0, 0, 9, 0]]).through, 0);
  assert.equal(drive([car(right)], ["east"], PLUS, TRIM, red, 40, [[0, 0, 9, 0]]).through, 1);
});
test("a cyclist beside a car does not hold it up, a cyclist across its way does", () => {
  const bike = (at: number[]): Mover => ({ ...car(at), wide: 0.6, front: 0.9, rear: -0.9 });
  assert.equal(drive([car(EAST), bike([-60, -3, 60, -3])], ["east", "bike"], PLUS, TRIM, free, 30).most, 2);
  const across = drive([car(EAST), bike(NORTH)], ["east", "bike"], PLUS, TRIM, free, 40);
  assert.deepEqual([across.hits, across.through], [0, 2]);
});
test("a car that stands in the way of the one with the permit may leave first", () => {
  const holder = car(EAST, 50), stuck = car(NORTH, 47), back = new Map<string, number>(), area = boxes(PLUS, TRIM, []);
  for (const [m, name] of [[holder, "east"], [stuck, "north"]] as const) mark(m, area, { from: name, to: `out ${name}`, rank: 2, turn: 1e9 }, back);
  settle([holder, stuck], 1, free, back);
  assert.equal(stuck.gates[0].held, false);
  holder.by = stuck;
  settle([holder, stuck], 2, free, back);
  assert.equal(stuck.gates[0].held, true);
});
test("where two lanes become one there is a crossing, so cars go in turn", () => {
  const roads = [road(0, 1, [0, 0, 60, 0], { lanes: [2, 0] }), road(1, 2, [60, 0, 120, 0], { lanes: [1, 0] })];
  assert.ok(boxes(roads, [0, 0, 0], []).at(60, 0));
  assert.equal(boxes([roads[0], { ...roads[1], lanes: [2, 0] }], [0, 0, 0], []).at(60, 0), null);
});
test("lanes that lie on each other belong to a crossing, a bridge over a street does not", () => {
  const low = road(0, 1, [-40, 0, 40, 0]), over = road(2, 3, [0, -40, 0, 40]);
  assert.ok(overlaps([low, over], [0, 0, 0, 0]).length > 0);
  assert.equal(overlaps([low, { ...over, up: true }], [0, 0, 0, 0]).length, 0);
  assert.ok(apart(5, 10));
  assert.ok(!apart(1.5, 30));
});
test("cars turn from the lane on that side, and straight on they never cross each other", () => {
  assert.deepEqual([0, 1, 2].map((lane) => fits(lane, 3, 2, "left")), [true, false, false]);
  assert.deepEqual([0, 1, 2].map((lane) => fits(lane, 3, 2, "right")), [false, false, true]);
  for (let few = 1; few < 5; few += 1) for (let many = 1; many < 5; many += 1) for (let lane = 1; lane < few; lane += 1) for (const a of [0, 0.99]) for (const b of [0, 0.99]) assert.ok(pick(lane, few, many, "on", a) >= pick(lane - 1, few, many, "on", b), `${lane} of ${few} into ${many}`);
  for (const turn of ["left", "on", "right"] as const) for (let few = 1; few < 5; few += 1) for (let many = 1; many < 5; many += 1) for (let lane = 0; lane < few; lane += 1) { const to = pick(lane, few, many, turn, 0.99); assert.ok(to >= 0 && to < many, `${turn} ${lane} of ${few} into ${many}: ${to}`); }
});
