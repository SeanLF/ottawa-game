import assert from "node:assert/strict";
import { test } from "node:test";
import { restored, shape } from "./state.ts";

const left = { style: "solarpunk", now: false, month: 2, hour: 20.5, camera: "shoulder", ride: "dogsled", mounties: false, vibration: false, who: "Female_Adult_08" };

test("a reload brings back month, hour, view, vehicle and the switches", () => { const { layers: _, game: __, fly: ___, ...now } = restored(left, {}); assert.deepEqual(now, left); });
test("the vibration and the Mounties are on until he turns them off", () => { const { vibration, mounties } = restored({}, {}); assert.ok(vibration && mounties); });
test("a saved word the page no longer knows does not cost him the rest", () => { const now = restored({ ...left, ride: "rocket" }, {}); assert.deepEqual([now.month, now.hour, now.ride], [2, 20.5, "walk"]); });
test("the address wins over what was saved, but only in what it names", () => { const now = restored(left, { month: 10 }); assert.deepEqual([now.month, now.hour], [10, 20.5]); });
test("nothing saved gives a July morning on foot", () => assert.deepEqual(restored({}, {}), shape.parse({})));
