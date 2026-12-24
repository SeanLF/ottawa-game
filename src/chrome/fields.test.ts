import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { change, clock, type Field, fieldsOf } from "./fields.ts";

const shape = z.object({ season: z.enum(["spring", "summer"]).default("summer"), hour: z.number().min(0).max(24).default(9.6), layers: z.object({ cars: z.boolean() }).default({ cars: true }) });
const fields = fieldsOf(z.toJSONSchema(shape, { io: "input" }), { "/hour": "Time" }), of = (path: string) => fields.find((f) => f.path === path) as Field;

test("a schema becomes one field for every value, nested ones with their own path", () => {
  assert.deepEqual(fields.map((f) => [f.path, f.kind, f.says]), [["/season", "choice", "Season"], ["/hour", "amount", "Time"], ["/layers/cars", "toggle", "Cars"]]);
});
test("a field that is held back is gone, with everything inside it", () => {
  assert.deepEqual(fieldsOf(z.toJSONSchema(shape, { io: "input" }), {}, ["/layers", "/hour"]).map((f) => f.path), ["/season"]);
});
test("a number without limits is an error, because a slider needs both ends", () => {
  assert.throws(() => fieldsOf(z.toJSONSchema(z.object({ speed: z.number() }))), /no control for \/speed/);
});
test("a step goes to the next quarter hour and stops at midnight", () => {
  assert.equal(change(of("/hour"), 9.6, 1), 9.75);
  assert.equal(change(of("/hour"), 9.6, -1), 9.5);
  assert.equal(change(of("/hour"), 9.75, 1), 10);
  assert.equal(change(of("/hour"), 24, 1), 24);
  assert.equal(change(of("/hour"), 0, -1), 0);
});
test("a choice stops at its ends, a toggle follows the direction", () => {
  assert.equal(change(of("/season"), "spring", 1), "summer");
  assert.equal(change(of("/season"), "summer", 1), "summer");
  assert.equal(change(of("/layers/cars"), true, -1), false);
});
test("the time reads as a clock", () => {
  assert.deepEqual([0, 9.6, 23.999, 24].map(clock), ["00:00", "09:36", "24:00", "24:00"]);
});
