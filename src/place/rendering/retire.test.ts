import assert from "node:assert/strict";
import { test } from "node:test";
import { retiring } from "./retire.ts";

test("a picture stays until no frame on its way can still use it", () => {
  const ended: string[] = [],
    old = retiring(3);
  old.later(() => ended.push("roof"));
  old.next();
  old.later(() => ended.push("wall"));
  old.next();
  assert.deepEqual(ended, []);
  old.next();
  assert.deepEqual(ended, ["roof"]);
  old.next();
  old.next();
  assert.deepEqual(ended, ["roof", "wall"]);
});
