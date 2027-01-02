import assert from "node:assert/strict";
import { test } from "node:test";
import { beside, keepUp } from "../../../life/people/walking-together.ts";
import { inHand, trail } from "./hand-holding.ts";
import { paces } from "./weapon-reaction.ts";

test("who hurries away from a weapon keeps the child by the hand, who runs for his life lets it run", () => {
  assert.ok(inHand({ act: "jog", pace: paces.walk, from: { x: 0, y: 0 } }));
  assert.ok(!inHand({ act: "jog", pace: paces.run }));
  assert.ok(!inHand({ act: "startle", since: 3 }));
  assert.ok(!inHand({ act: "stand", pace: 0.02 }));
});
test("the hands stay together when the parent goes twice as fast as usual", () => {
  for (const v of [0.9, 1.4, paces.walk]) {
    const lead = { x: 0, y: 0, face: 0.4, pace: 0.9 },
      side = -0.52,
      dt = 1 / 60;
    let child = { x: 0, y: 0, face: 0.4 };
    for (let t = 0; t < 6; t += dt) {
      lead.x += Math.cos(lead.face) * v * dt;
      lead.y += Math.sin(lead.face) * v * dt;
      child = keepUp(child, lead, side, trail(v, lead.pace), dt, () => true);
    }
    const [x, y] = beside(lead, side, 0);
    assert.ok(
      Math.hypot(child.x - x, child.y - y) < 0.06,
      `${v} m/s: ${Math.hypot(child.x - x, child.y - y).toFixed(2)} m apart`,
    );
  }
});
