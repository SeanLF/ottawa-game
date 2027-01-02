import assert from "node:assert/strict";
import { test } from "node:test";
import { atMost, flight } from "./in-flight-limit.ts";

const never = new Promise<void>(() => {});
test("no more than two pictures wait on the chip, and one that lands makes room", async () => {
  const f = flight(2, 1000, () => 0);
  f.send(Promise.resolve());
  f.send(never);
  assert.equal(f.full(), true);
  await Promise.resolve();
  assert.equal(f.full(), false);
});
test("pictures that the browser never reports back do not stop the drawing for good", () => {
  let now = 0;
  const f = flight(2, 1000, () => now);
  f.send(never);
  now = 5;
  f.send(never);
  assert.equal(f.full(), true);
  now = 1001;
  assert.equal(f.full(), false);
});
test("a report that fails makes room as well", async () => {
  const f = flight(1, 1000, () => 0);
  f.send(Promise.reject(new Error("lost")));
  await Promise.resolve();
  assert.equal(f.full(), false);
});
test("waiting for the chip ends by itself", async () => {
  await atMost(never, 10);
  await atMost(Promise.reject(new Error("lost")), 1000);
});
