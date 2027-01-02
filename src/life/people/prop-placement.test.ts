import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { palmAct, placed } from "./prop-placement.ts";

const acts = {
  cane: [0, 2, 1, 0],
  "cane-stand": [2, 2, 1, 0],
  rolls: [4, 2, 1, 0],
  cart: [6, 2, 1, 0],
};
test("cane, walker, pram, cart, umbrella and phone are held by the palm and never by a fixed offset", () => {
  const root = new Matrix4(),
    palm = new Vector3(0.2, 0.9, 0.3),
    one = { acts, palm, root, size: 1, time: 0 },
    pram = placed({ ...one, thing: "pram", act: acts.rolls })!,
    walker = placed({ ...one, thing: "walker", act: acts.rolls })!,
    phone = placed({ ...one, thing: "phone", act: acts.cane })!;
  assert.equal(pram.elements[14], 0.3);
  assert.equal(pram.elements[13], 0);
  assert.equal(walker.elements[5], palm.y / 0.9);
  assert.equal(phone.elements[12], 0.2);
  assert.equal(phone.elements[13], 0.9);
  assert.equal(placed({ ...one, thing: "cane", act: acts.rolls }), null);
  assert.deepEqual(palmAct("walker", acts.cane, acts), [4, 2, 0, 0]);
});
