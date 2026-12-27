import assert from "node:assert/strict";
import { test } from "node:test";
import { sound } from "./aerial.ts";

const phone = {
  get volume() {
    return 1;
  },
  set volume(_: number) {
    /* an iPhone forgets it */
  },
  muted: false,
};
test("a voice is heard over the live radio, also on an iPhone, where a page cannot turn a player down", () => {
  sound(phone, 0.02, true);
  assert.equal(phone.muted, true);
  sound(phone, 0.6, true);
  assert.equal(phone.muted, false);
  const desk = { volume: 1, muted: false };
  sound(desk, 0.02, false);
  assert.deepEqual(desk, { volume: 0.02, muted: false });
});
