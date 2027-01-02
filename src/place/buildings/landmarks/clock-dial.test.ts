import assert from "node:assert/strict";
import test from "node:test";
import { bars, hands, NUMERALS, numeral, numeralAt, spot, star } from "./clock-dial.ts";

const middle = (hour: number) => {
  const l = numeral(hour).flatMap((b) => [b.from, b.to]);
  return [0, 1].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length);
};
const near = (a: readonly number[], b: readonly number[], by = 0.03) => a.every((v, k) => Math.abs(v - b[k]) < by);

test("XII stands at the top and III to the right, for somebody in front of the clock", () => {
  assert.equal(NUMERALS[11], "XII");
  assert.equal(NUMERALS[2], "III");
  assert.ok(middle(12)[1] > 0.7 && Math.abs(middle(12)[0]) < 0.03);
  assert.ok(middle(3)[0] > 0.7 && Math.abs(middle(3)[1]) < 0.03);
  for (let h = 1; h <= 12; h += 1) assert.ok(near(middle(h), spot(numeralAt(h), Math.hypot(...middle(h)))), `${h}`);
});
test("a numeral is read clockwise with its foot to the middle: the cross of XI comes before its I", () => {
  const ten = numeral(11).find((b) => b.wide === 0.03 && Math.hypot(b.from[0] - b.to[0], b.from[1] - b.to[1]) < 0.08);
  assert.ok(ten);
  const at = (Math.atan2((ten.from[0] + ten.to[0]) / 2, (ten.from[1] + ten.to[1]) / 2) * 180) / Math.PI;
  assert.ok(at < -30 && at > -40, `${at}`);
});
test("the hands follow the hour of the world", () => {
  const at = hands(9.6);
  assert.ok(at.hour > numeralAt(9) && at.hour < numeralAt(10));
  assert.ok(Math.abs(at.minute - 36 * 6) < 1e-6);
  assert.deepEqual(hands(0), { hour: 0, minute: 0 });
  assert.equal(hands(15).hour, numeralAt(3));
  assert.equal(hands(12).hour, 0);
});
test("a small triangle points at each odd hour, and the great ones at the even hours", () => {
  const ends = star().flatMap((b) => [b.from, b.to]);
  for (let h = 1; h <= 12; h += 1)
    assert.equal(ends.filter((p) => near(p, spot(h * 30, 0.58), 1e-6)).length, 2, `${h}`);
});
test("nothing of the face reaches over its rim", () => {
  for (const b of bars()) for (const p of [b.from, b.to]) assert.ok(Math.hypot(...p) < 1);
});
