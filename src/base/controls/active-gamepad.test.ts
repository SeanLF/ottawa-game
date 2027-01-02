import assert from "node:assert/strict";
import { test } from "node:test";
import { holderOf } from "./active-gamepad.ts";

const pad = (index: number, { axes = [0, 0, 0, 0], pressed = false }: { axes?: number[]; pressed?: boolean } = {}) => ({
  index,
  axes,
  buttons: [{ pressed, touched: pressed, value: Number(pressed) }],
});
test("the controller that is used is the one, by a stick alone too", () => {
  assert.equal(holderOf([pad(0), pad(1, { pressed: true })], null)?.index, 1);
  assert.equal(holderOf([pad(0), pad(1, { axes: [0, -0.8, 0, 0] })], { index: 0 })?.index, 1);
});
test("a stick that rests a little off its middle does not take over", () =>
  assert.equal(holderOf([pad(0, { axes: [0.08, 0, 0, 0] }), pad(1)], { index: 1 })?.index, 1));
test("when nothing is pressed it stays with the last one, and with that one while both are used", () => {
  assert.equal(holderOf([pad(0), pad(1)], { index: 1 })?.index, 1);
  assert.equal(holderOf([pad(0, { pressed: true }), pad(1, { pressed: true })], { index: 1 })?.index, 1);
});
test("one that was unplugged is let go", () => {
  assert.equal(holderOf([pad(0)], { index: 1 })?.index, 0);
  assert.equal(holderOf([], { index: 1 }), null);
});
