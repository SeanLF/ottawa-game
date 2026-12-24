import assert from "node:assert/strict";
import { test } from "node:test";
import { type Family, glyphs, keyOn, padOf } from "./family.ts";

const ids: [string, Family, string][] = [
  ["DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", "playstation", "DualSense"],
  ["Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)", "playstation", "DualShock 4"],
  ["54c-ce6-DualSense Wireless Controller", "playstation", "DualSense"],
  ["054c-05c4-Wireless Controller", "playstation", "DualShock 4"],
  ["DualSense Wireless Controller Extended Gamepad", "playstation", "DualSense"],
  ["Xbox 360 Controller (XInput STANDARD GAMEPAD)", "xbox", "Xbox controller"],
  ["Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", "xbox", "Xbox controller"],
  ["45e-28e-Microsoft X-Box 360 pad", "xbox", "Xbox controller"],
  ["Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)", "nintendo", "Nintendo controller"],
  ["57e-2009-Pro Controller", "nintendo", "Nintendo controller"],
  ["8BitDo Ultimate (Vendor: 2dc8 Product: 3106)", "plain", "Controller"],
  ["Controller", "plain", "Controller"],
  ["", "plain", "Controller"],
];
test("a controller is known by its maker, in the words of every browser", () => {
  for (const [id, family, says] of ids) assert.deepEqual(padOf(id), { family, says }, id);
});
test("the maker's number wins over the name", () => {
  assert.equal(padOf("Xbox style pad (Vendor: 057e Product: 2009)").family, "nintendo");
});
test("Nintendo swaps the letters, not the places", () => {
  const face = (f: Family) => (["Bottom", "Right", "Left", "Top"] as const).map((k) => glyphs[f][`Gamepad_FaceButton_${k}`]?.[1]).join("");
  assert.equal(face("xbox"), "ABXY");
  assert.equal(face("nintendo"), "BAYX");
});
test("a pad without a touchpad is never told to press one", () => {
  const keys = ["Touchpad", "Gamepad_DPad_Down"];
  assert.equal(keyOn("playstation", keys), "Touchpad");
  for (const f of ["xbox", "nintendo", "plain"] as const) assert.equal(keyOn(f, keys), "Gamepad_DPad_Down");
  assert.equal(keyOn("xbox", ["Touchpad"]), undefined);
});
