import assert from "node:assert/strict";
import { test } from "node:test";
import { afterwards, demand, late } from "./lazy-loading.ts";

const tick = () =>
  new Promise((done) => {
    setTimeout(done, 0);
  });
test("a late piece is marked pending until its promise settles and lands in the lab", async () => {
  const lab: Record<string, unknown> = {},
    systems = new Map<string, boolean>(),
    it = late("piece", Promise.resolve(4), lab, systems);
  assert.equal(it.now, null);
  assert.equal(systems.get("piece"), false);
  await tick();
  assert.equal(it.now, 4);
  assert.equal(lab.piece, 4);
  assert.equal(systems.get("piece"), true);
});
test("a demand asks only once while it waits, then keeps what it made", async () => {
  const lab: Record<string, unknown> = {};
  let calls = 0;
  const it = demand(
    "asked",
    async () => {
      calls += 1;
      return 6;
    },
    lab,
    10,
  );
  await Promise.all([it.ask(), it.ask()]);
  assert.equal(calls, 1);
  assert.equal(it.now, 6);
  assert.equal(lab.asked, 6);
});
test("an afterwards piece waits for the cover to open", async () => {
  const lab: Record<string, unknown> = {};
  let go = () => {},
    made = 0;
  const opened = new Promise<void>((done) => {
      go = done;
    }),
    it = afterwards(
      "later",
      async () => {
        made += 1;
        return 8;
      },
      () => opened,
      lab,
    );
  await tick();
  assert.equal(made, 0);
  assert.equal(it.now, null);
  go();
  await opened;
  await tick();
  assert.equal(made, 1);
  assert.equal(it.now, 8);
  assert.equal(lab.later, 8);
});
