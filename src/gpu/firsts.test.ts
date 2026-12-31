import assert from "node:assert/strict";
import { test } from "node:test";
import { firsts } from "./firsts.ts";

test("the first pictures count for each street with each room, not for the street alone", () => {
  const first = firsts<object>(2),
    street = {},
    room = {};
  assert.deepEqual([first(street, street), first(street, street), first(street, street)], [true, true, false]);
  assert.deepEqual([first(street, room), first(street, room), first(street, room)], [true, true, false]);
  assert.equal(first({}, room), true);
});
