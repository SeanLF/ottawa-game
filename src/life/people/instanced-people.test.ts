import assert from "node:assert/strict";
import { test } from "node:test";
import { Surface } from "../../base/drawing/blocks/surface.ts";
import { faceOf } from "./face-share.ts";

test("two different people's faces share one material", () => {
  let made = 0;
  const make = (who: string) => () => {
    made += 1;
    return new Surface(`face ${who}`, () => ({ look: "cloth" }));
  };
  const one = faceOf({ id: "one" }, { head: "one" }, make("one")),
    other = faceOf({ id: "two" }, { head: "two" }, make("two"));
  assert.equal(one, other);
  assert.equal(made, 1);
});
