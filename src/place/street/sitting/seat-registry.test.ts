import assert from "node:assert/strict";
import { test } from "node:test";
import { type Bank, banks, lends } from "./seat-registry.ts";

const chair = (x: number): Bank => ({ near: () => [{ x, y: 0, z: 0, face: 0 }] }),
  found = (): number[] => [...banks.values()].flatMap((b) => [...b.near(0, 0)]).map((s) => s.x);

test("two copies of one hall offer their own seats, and each takes back only its own", () => {
  const old = lends("chateau today", chair(1)),
    next = lends("chateau today", chair(2));
  assert.deepEqual(found(), [1, 2]);
  old();
  assert.deepEqual(found(), [2]);
  next();
  assert.deepEqual(found(), []);
});
