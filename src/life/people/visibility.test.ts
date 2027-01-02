import assert from "node:assert/strict";
import { test } from "node:test";
import { standingShare, unseen } from "./visibility.ts";

test("somebody far away or behind the view is unseen, and somebody in front is seen", () => {
  const viewer = { x: 0, y: 0, look: 0 };
  assert.equal(unseen({ x: 100, y: 0 }, 100, viewer), false);
  assert.equal(unseen({ x: -100, y: 0 }, 100, viewer), true);
  assert.equal(unseen({ x: 0, y: 100 }, 100, viewer), true);
  assert.equal(unseen({ x: 111, y: 0 }, 111, viewer), true);
  assert.equal(unseen({ x: 0, y: 0 }, 0, viewer), false);
});
test("the share of guests near the player counts all people as at least twenty", () => {
  const people = [
    { x: 1, y: 0, guest: true },
    { x: 2, y: 0, guest: true },
    { x: 90, y: 0, guest: true },
    { x: 1, y: 0, guest: false },
  ];
  assert.equal(
    standingShare(people, (p) => p.guest, { x: 0, y: 0 }, 10),
    2 / 20,
  );
  assert.equal(
    standingShare(people, (p) => p.guest, { x: 0, y: 0 }, 100),
    3 / 20,
  );
});
