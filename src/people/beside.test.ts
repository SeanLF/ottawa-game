import assert from "node:assert/strict";
import { test } from "node:test";
import { beside, keepUp, type Spot, yields } from "./beside.ts";

const near = (a: number, b: number, by: number) => { assert.ok(Math.abs(a - b) < by, `${a} against ${b}`); };
test("a positive side is to the right of somebody walking north", () => { const [x, y] = beside({ x: 0, y: 0, face: Math.PI / 2 }, 0.7, 0); near(x, 0.7, 1e-9); near(y, 0, 1e-9); });
test("back is behind", () => { const [x, y] = beside({ x: 0, y: 0, face: 0 }, 0, 0.8); near(x, -0.8, 1e-9); near(y, 0, 1e-9); });
test("a companion stays within reach of a hand through a corner and never jumps", () => {
  const lead = { x: 0, y: 0, face: 0, pace: 1 };
  let own: Spot = { x: 0, y: 0.56, face: 0 };
  for (let k = 0; k < 600; k += 1) {
    lead.face += k > 200 && k < 260 ? 1.57 / 60 : 0;
    lead.x += Math.cos(lead.face) * 1 / 60; lead.y += Math.sin(lead.face) / 60;
    const next = keepUp(own, lead, -0.56, 0, 1 / 60, () => true);
    assert.ok(Math.hypot(next.x - own.x, next.y - own.y) < 0.07);
    own = next;
    if (k > 60) { const d = Math.hypot(own.x - lead.x, own.y - lead.y); assert.ok(d > 0.48 && d < 0.64, d.toFixed(2)); }
  }
});
test("where there is no room beside, the companion falls in behind", () => { const lead = { x: 0, y: 0, face: 0, pace: 0 }; let own: Spot = { x: 0, y: -0.7, face: 0 }; for (let k = 0; k < 300; k += 1) own = keepUp(own, lead, 0.7, 0, 1 / 60, (_, y) => y > -0.4); near(own.x, -0.8, 0.05); assert.ok(own.y > -0.3); });
test("whoever hears a bell steps to the side they already stand on", () => { const by = { x: 0, y: 0, dx: 1, dy: 0, left: 2 }; assert.ok(yields({ x: 5, y: 0.3 }, by)[1] > 0); assert.ok(yields({ x: 5, y: -0.3 }, by)[1] < 0); });
