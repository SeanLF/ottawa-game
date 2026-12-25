import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, type Tint } from "../signboard.ts";
import { LETTERS } from "./ink.ts";

const grey = (v: number): Tint => [v, v, v], on = (plate: number) => contrast(grey(plate), [...(plate > LETTERS.from ? LETTERS.dark : LETTERS.pale)]);
test("the letters can be read on a plate of any brightness", () => {
  for (let k = 0; k <= 100; k += 1) assert.ok(on(k / 100) >= 3, `plate ${k / 100}: ${on(k / 100).toFixed(1)} to 1`);
});
test("street names and plaques, dark on white, read far better than the limit", () => { assert.ok(on(1) >= 10); });
