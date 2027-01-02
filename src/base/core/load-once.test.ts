import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "./load-once.ts";

test("two scenes that ask for the same sheet get the same one", async () => {
  let made = 0;
  const ask = () =>
      once("sheet a", async () => {
        made += 1;
        return {};
      }),
    [a, b] = await Promise.all([ask(), ask()]);
  assert.equal(a, b);
  assert.equal(await ask(), a);
  assert.equal(made, 1);
});
test("a sheet that failed to load may be asked for again", async () => {
  await assert.rejects(once("sheet b", () => Promise.reject(new Error("502"))));
  assert.equal(await once("sheet b", async () => "here"), "here");
});
