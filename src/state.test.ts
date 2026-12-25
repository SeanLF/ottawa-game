import assert from "node:assert/strict";
import { test } from "node:test";
import { restored, shape } from "./state.ts";

const left = { style: "solarpunk", now: false, month: 2, hour: 20.5, camera: "shoulder", ride: "dogsled" };

test("a reload brings back month, hour, view and vehicle", () => { const { layers: _, game: __, ...now } = restored(left, {}); assert.deepEqual(now, left); });
test("the vibration is on until he turns it off, and then stays off", () => assert.deepEqual([restored({}, {}).vibration, restored({ vibration: false }, { month: 2 }).vibration], [true, false]));
test("a saved word the page no longer knows does not cost him the rest", () => { const now = restored({ ...left, ride: "rocket" }, {}); assert.deepEqual([now.month, now.hour, now.ride], [2, 20.5, "walk"]); });
test("the address wins over what was saved, but only in what it names", () => { const now = restored(left, { month: 10 }); assert.deepEqual([now.month, now.hour], [10, 20.5]); });
test("nothing saved gives a July morning on foot", () => assert.deepEqual(restored({}, {}), shape.parse({})));
