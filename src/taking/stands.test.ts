import assert from "node:assert/strict";
import { test } from "node:test";
import kinds from "../traffic.json" with { type: "json" };
import { changes, KINDS, type Stand, waiting } from "./stands.ts";
import { rides } from "./taking.ts";

const street: Stand[] = Array.from({ length: 200 }, (_, k) => ({ kind: KINDS[k % KINDS.length], x: (k % 20) * 9 - 90, y: Math.floor(k / 20) * 9 - 45, face: k, seed: k * 37, city: KINDS[k % KINDS.length] === "rack_way" ? 2 : 1 })), me = { x: 0, y: 0 };
test("the same bikes stand at the same stands, not at every one, and never more than the limit", () => {
  const all = waiting(street, me, false);
  assert.deepEqual(waiting(street, me, false), all);
  assert.ok(all.length > 3 && all.length <= rides.stands.most);
  assert.ok(waiting(street.slice(0, 12), me, false).length < 12);
  for (const b of all) assert.ok(b.model in kinds.bikes.kinds && b.model in rides.takes && b.paint in kinds.bikes.paints, b.model);
});
test("in Solarpunk they are all alike, because they belong to everybody", () => {
  const all = waiting(street, me, true);
  assert.ok(all.length > 3);
  for (const b of all) assert.deepEqual([b.model, b.paint], [rides.stands.shared.model, rides.stands.shared.paint]);
});
test("a bike he took does not come back, and those far behind him are cleared away", () => {
  const all = waiting(street, me, false), first = changes(new Map(), all, new Set([all[0].key]));
  assert.equal(first.put.length, all.length - 1);
  const stand = new Map(first.put.map((b) => [b.key, b]));
  assert.deepEqual(changes(stand, all, new Set([all[0].key])), { put: [], away: [] });
  assert.equal(changes(stand, waiting(street, { x: 900, y: 0 }, false), new Set()).away.length, stand.size);
});
