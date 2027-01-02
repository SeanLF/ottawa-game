import assert from "node:assert/strict";
import { test } from "node:test";
import { headOf } from "./headshot-effects.ts";

test("only a real shot to the head of an eligible target sends its kind", () => {
  assert.equal(headOf("head", {}, "zombie"), "zombie");
  assert.equal(headOf("head", {}, "officer"), "officer");
  assert.equal(headOf("head", {}, "person"), "person");
  assert.equal(headOf("chest", {}, "zombie"), null);
  assert.equal(headOf("head", { by: "bat" }, "zombie"), null);
  assert.equal(headOf("head", { soft: "seeds" }, "person"), null);
  assert.equal(headOf("head", {}, null), null);
});
