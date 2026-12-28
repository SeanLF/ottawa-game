import assert from "node:assert/strict";
import { test } from "node:test";
import { carried } from "./carried.ts";

const one = (shown: string, carry = "", told?: { act: string }): string => carried({ shown, carry, told });
test("what is in a hand follows the act, the weather and what was told", () => {
  assert.equal(one("films"), "phone");
  assert.equal(one("walk", "", { act: "films" }), "phone");
  assert.equal(one("films", "", { act: "talk" }), "");
  assert.equal(one("asks"), "mic");
  assert.equal(one("asks-stand"), "mic");
  assert.equal(one("umbrella", "cup"), "cup");
  assert.equal(one("umbrella", "bag"), "umbrella");
  assert.equal(one("bag"), "bag");
  assert.equal(one("pram", "pram"), "pram");
  assert.equal(one("huddles"), "bedroll");
  assert.equal(one("sleeps"), "bedroll");
  assert.equal(one("smokes"), "cigarette");
  assert.equal(one("carts"), "cart");
  assert.equal(one("carts-stand"), "cart");
  assert.equal(one("rolls"), "walker");
  assert.equal(one("rolls-stand"), "walker");
  assert.equal(one("cane"), "cane");
  assert.equal(one("cane-stand"), "cane");
  assert.equal(one("walk"), "");
});
