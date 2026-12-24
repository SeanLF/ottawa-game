import assert from "node:assert/strict";
import { test } from "node:test";
import { admit, type City, type Known, nothing, replay } from "./records.ts";

const known: Known = { models: new Set(["kit/bench"]), tables: { traffic: { cars: { most: 90 } }, flow: {}, months: [{ snow: 1 }] } };
const bench = { kind: "thing", id: "b1", value: { model: "kit/bench", x: 10, y: 8 } };
const after = (...asked: unknown[]) => asked.reduce<City>((city, a) => { const v = admit(city, a, known); assert.ok(v.ok, JSON.stringify(v)); return v.city; }, nothing);

test("a bench is put down, moved and taken away again", () => {
  assert.equal(after(bench).thing.b1.size, 1);
  assert.equal(after(bench, { ...bench, value: { ...bench.value, x: 12 } }).thing.b1.x, 12);
  assert.deepEqual(after(bench, { ...bench, value: null }), nothing);
});
test("what would break the city is refused with a reason", () => {
  const no = (asked: unknown, city: City = nothing) => { const v = admit(city, asked, known); assert.equal(v.ok, false, JSON.stringify(asked)); return v.ok ? "" : v.why.join(); };
  assert.match(no({ ...bench, value: { ...bench.value, model: "kit/tank" } }), /no model/);
  assert.match(no({ ...bench, id: "b2" }, after(bench)), /already stands/);
  assert.match(no({ ...bench, value: { ...bench.value, x: 1e9 } }), /value\.x/);
  assert.match(no({ kind: "tune", id: "t", value: { table: "traffic", path: ["cars", "most"], value: "many" } }), /number/);
  assert.match(no({ kind: "tune", id: "t", value: { table: "traffic", path: ["__proto__", "x"], value: 1 } }), /no value/);
  assert.match(no({ kind: "thing", id: "gone", value: null }), /no thing/);
  no("nonsense");
  no({ kind: "weapon", id: "a", value: {} });
});
test("the log alone gives the city back, and one bad line does not lose the rest", () => {
  const lines = [JSON.stringify({ at: "2026-12-24T20:00:00Z", ...bench }), JSON.stringify({ kind: "old", id: "x", value: 1 }), ""];
  assert.equal(replay(lines).thing.b1.x, 10);
});
