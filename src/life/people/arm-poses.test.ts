import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { HOLDS, holder } from "./arm-poses.ts";
import { person } from "./person.fixture.ts";

const palmOf = (tall: number, name: string, s: "l" | "r") => {
  const body = person(tall),
    own = holder(body),
    m = own.armsOf(name).get(own.of(`hand_${s}`)) as Matrix4;
  return { at: own.palm(s).applyMatrix4(m), body, own };
};
test("the parent's low hand and the child's raised hand meet at one height", () => {
  const up = palmOf(1.72, "lead", "l").at,
    child = palmOf(1.43, "led", "r").at.multiplyScalar(0.86);
  assert.ok(Math.abs(up.y - child.y) < 0.1, `${up.y.toFixed(2)} and ${child.y.toFixed(2)}`);
});
test("an umbrella is held before the chest, a bag hangs beside the leg", () => {
  for (const tall of [1.6, 1.75, 1.88]) {
    const u = palmOf(tall, "umbrella", "r").at,
      b = palmOf(tall, "bag", "r").at;
    assert.ok(u.y > tall * 0.62 && u.z > 0.15);
    assert.ok(b.y < tall * 0.5 && Math.abs(b.x) > 0.2);
  }
});
test("both hands on a pram are level", () => {
  const [l, r] = (["l", "r"] as const).map((s) => palmOf(1.75, "pram", s).at);
  assert.ok(l.distanceTo(new Vector3(-r.x, r.y, r.z)) < 0.03);
});
test("arms follow the chest", () => {
  const body = person(1.75),
    own = holder(body),
    chest = new Matrix4().makeTranslation(0, 0.1, 0);
  for (const name of Object.keys(HOLDS))
    for (const [k, m] of own.with(name, chest))
      assert.ok(
        new Vector3().applyMatrix4(m).distanceTo(new Vector3().applyMatrix4(own.armsOf(name).get(k) as Matrix4)) - 0.1 <
          1e-6,
      );
});
