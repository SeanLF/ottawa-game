import assert from "node:assert/strict";
import { test } from "node:test";
import { forPeople } from "./items-names.ts";

test("names are for people, not ids", () => {
  assert.equal(forPeople("stop_sign"), "Stop sign");
  assert.equal(forPeople("lamp-cobra"), "Lamp cobra");
  assert.equal(forPeople("Ottawa Sign"), "Ottawa Sign");
  assert.equal(forPeople("stop"), "Stop");
});
