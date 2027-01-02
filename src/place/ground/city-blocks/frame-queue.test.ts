import assert from "node:assert/strict";
import { test } from "node:test";
import { turns } from "./frame-queue.ts";

const rig = (free = false) => {
  const frames: (() => void)[] = [],
    turn = turns(
      (work) => frames.push(work),
      () => free,
    ),
    done: string[] = [];
  const pass = async () => {
    const now = frames.splice(0);
    for (const work of now) work();
    await new Promise(setImmediate);
  };
  const block = async (name: string) => {
    for (const part of ["walls", "ground"]) {
      await turn();
      done.push(`${name} ${part}`);
    }
  };
  return { pass, block, done };
};

test("two blocks that grow together do one part in each frame, by turns", async () => {
  const { pass, block, done } = rig();
  void block("a");
  void block("b");
  const seen: number[] = [];
  for (let k = 0; k < 5; k += 1) {
    await pass();
    seen.push(done.length);
  }
  assert.deepEqual(seen, [1, 2, 3, 4, 4]);
  assert.deepEqual(done, ["a walls", "b walls", "a ground", "b ground"]);
});

test("behind the cover nothing waits for a frame", async () => {
  const { block, done } = rig(true);
  await block("a");
  assert.equal(done.length, 2);
});
