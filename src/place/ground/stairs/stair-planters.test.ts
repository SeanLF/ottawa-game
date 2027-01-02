import assert from "node:assert/strict";
import { test } from "node:test";
import { flight, type Stair } from "./stair-flight.ts";
import { beds } from "./stair-planters.ts";

const plain: Stair = { id: 1, wide: 2, sort: 0, n: 10, at: [0, 0, 10, 9.8, 5, 0, 11.6, 9.8] },
  hash = (x: number, y: number) => Math.abs(Math.sin(x * 12.9 + y * 78.2) * 437.5) % 1;

test("plants stand on the side walls, never on the steps, and only in Solarpunk", () => {
  const all = beds(flight(plain), hash);
  assert.ok(all.length > 12);
  for (const p of all) {
    assert.ok(Math.abs(p.y) > 1 && Math.abs(p.y) < 1.32);
    assert.equal(p.only, "solarpunk");
    assert.ok(p.z > 10 + p.x * 0.32);
  }
});
test("two steps before a door get no planted walls", () => {
  assert.equal(beds(flight({ ...plain, n: 2 }), hash).length, 0);
});
