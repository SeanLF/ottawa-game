import assert from "node:assert/strict";
import { test } from "node:test";
import { awake } from "./wake-lock.ts";

test("the screen stays on while he plays, comes back after another app, and may go dark once he is away", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const page = { visibilityState: "visible" },
    all: { released: boolean; release: () => Promise<void> }[] = [];
  Object.assign(globalThis, { document: page, addEventListener: () => {}, removeEventListener: () => {} });
  let quiet = 0;
  const looks = async (): Promise<number> => {
    t.mock.timers.tick(5000);
    await new Promise(setImmediate);
    return all.filter((one) => !one.released).length;
  };
  const stop = awake(() => quiet, {
    request: () => {
      const one = {
        released: false,
        release: () => {
          one.released = true;
          return Promise.resolve();
        },
      };
      all.push(one);
      return Promise.resolve(one as unknown as WakeLockSentinel);
    },
  });
  assert.equal(await looks(), 1);
  assert.equal(await looks(), 1);
  assert.equal(all.length, 1);
  all[0].released = true;
  page.visibilityState = "hidden";
  assert.equal(await looks(), 0);
  page.visibilityState = "visible";
  assert.equal(await looks(), 1);
  quiet = 181;
  assert.equal(await looks(), 0);
  stop();
});
