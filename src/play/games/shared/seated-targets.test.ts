import assert from "node:assert/strict";
import { test } from "node:test";
import { hideSitter, seatKey, sitterGone } from "../../../place/street/sitting/hidden-sitters.ts";
import { struck } from "../zombies/gun-state.ts";
import { sitterBody, staysSpared } from "./seated-targets.ts";

const sitter = {
  x: 4,
  y: 0,
  z: 0,
  face: 0,
  own: 7,
  kind: 1,
  id: "Male_Adult_01",
  size: 1,
  key: seatKey("rests", 4, 0, 7),
};
test("a person on a seat can be shot at the height they actually sit", () => {
  for (const high of [0.4, 0.8]) {
    const hit = struck([0, 0, high], [1, 0, 0], [sitterBody(sitter)], 10);
    assert.ok(hit, `high ${high}`);
  }
  assert.equal(struck([0, 0, 1.7], [1, 0, 0], [sitterBody(sitter)], 10), null);
});
test("children, the spared, the memorial and the shielded stay spared in every pose", () => {
  const none = { child: false, spared: false, solemn: false, shielded: false };
  assert.equal(staysSpared(none), false);
  for (const one of ["child", "spared", "solemn", "shielded"] as const)
    assert.equal(staysSpared({ ...none, [one]: true }), true);
});
test("a seat that was hit stays empty for a while", () => {
  hideSitter(sitter.key, 20);
  assert.equal(sitterGone(sitter.key, 19), true);
  assert.equal(sitterGone(sitter.key, 21), false);
});
