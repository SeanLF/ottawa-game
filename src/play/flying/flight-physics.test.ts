import assert from "node:assert/strict";
import { test } from "node:test";
import { parked, type Wish } from "../player/move.ts";
import { harm, health } from "../police/health.ts";
import { CRASH, type Fly, flown, flyers, glides, hurts, paceAt, steep } from "./flight-physics.ts";

const none: Wish = { ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 };
const fly = (id: Fly, wish: Partial<Wish>, seconds: number, { tilt = 0, lift = 60, fps = 60 } = {}) => {
  const m = parked(0),
    w = { ...none, ...wish };
  for (let t = 0; t < seconds; t += 1 / fps) {
    const { turned, climbed } = flown(flyers[id], m, w, { lift, tilt, pace: paceAt(lift, w.hurry, t) }, 1 / fps);
    w.look += turned;
    lift += climbed;
  }
  return { m, look: w.look, lift, speed: Math.hypot(m.vx, m.vy) };
};
test("letting go hovers, but the plane flies on and never slower than it can", () => {
  for (const id of ["arms", "broom", "drone"] as const) {
    const { m, lift } = fly(id, {}, 3);
    assert.ok(Math.hypot(m.vx, m.vy) < 0.01 && lift === 60, id);
  }
  for (const ahead of [0, -1, 0.2]) assert.ok(fly("plane", { ahead }, 6).speed >= 21.9, `${ahead}`);
});
test("the stick to the right turns to the right and leans there; the drone slides and keeps its look", () => {
  for (const id of ["arms", "broom", "plane"] as const) {
    const { look, m } = fly(id, { ahead: 1, side: 1 }, 0.8);
    assert.ok(look < -0.5 && m.lean > 0.2 && m.lean <= flyers[id].bank, id);
  }
  const { look, m } = fly("drone", { side: 1 }, 1);
  assert.ok(look === 0 && m.vy < -5 && Math.abs(m.vx) < 1e-6 && m.lean > 0.2);
});
test("in a hurry he goes where he looks, and a dive ends above the street at any frame rate", () => {
  assert.ok(fly("arms", { ahead: 1, hurry: true }, 2, { tilt: 0.7 }).lift > 100);
  assert.equal(fly("arms", { ahead: 1 }, 2, { tilt: 0.7 }).lift, 60);
  for (const fps of [30, 60, 120])
    for (const id of ["arms", "broom", "plane"] as const) {
      const { lift } = fly(id, { ahead: 1, hurry: true }, 8, { tilt: -1.4, fps });
      assert.ok(lift > 2.5 && lift < 4, `${id} ${fps} ${lift}`);
    }
  assert.equal(steep(flyers.drone, true, -1), 0);
  assert.equal(steep(flyers.plane, false, 0.1), 0);
});
test("over a roof he flies on, and lands only on purpose or nearly still", () => {
  assert.deepEqual(
    [
      glides(flyers.arms, 20, 0),
      glides(flyers.arms, 1, 0),
      glides(flyers.arms, 20, -1),
      glides(flyers.plane, 0, 0),
      glides(flyers.plane, 22, -1),
    ],
    [true, false, false, true, false],
  );
  assert.ok(fly("plane", {}, 3, { lift: 0.5 }).lift > 2.5);
});
test("a wall hurts from 20 m/s on, and one wall alone does not kill", () => {
  assert.equal(hurts(CRASH - 1), 0);
  assert.ok(harm("crash", hurts(CRASH)) > 20 && harm("crash", hurts(110)) < health.full);
});
