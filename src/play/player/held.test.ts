import assert from "node:assert/strict";
import { test } from "node:test";
import { knocked } from "../rides/collision-bounce.ts";
import { atWall, bumped, type Held } from "./contact.ts";
import { parked, roll, rows, STEP, vehicles } from "./move.ts";

test("every ride that is held against a wall for 8 s rumbles once, although it bounces back", () => {
  for (const ride of vehicles)
    for (const hurry of [false, true]) {
      const row = rows[ride],
        m = parked(),
        into = hurry ? Math.min(row.hurry, 16) : row.cruise;
      let x = -0.4,
        held: Held[] = [],
        felt = 0;
      m.vx = into;
      for (let t = 0; t < 8; t += STEP) {
        const me = { x, y: 0, vx: m.vx, vy: m.vy },
          touch = x > -0.35 && m.vx > 0 ? atWall([0, -50, 0, 50], me) : null,
          next = bumped(held, touch ? [touch] : [], me, t);
        held = next.held;
        if (next.felt) felt += 1;
        if (touch) knocked({ ...row.knock, throws: undefined }, m, -1, 0);
        roll(row, m, { ahead: 1, side: 0, go: 1, brake: 0, hurry: false, look: 0 }, { slope: 0, most: Infinity }, STEP);
        x = Math.min(-0.3, x + m.vx * STEP);
      }
      assert.equal(felt, 1, `${ride}${hurry ? " in a hurry" : ""} rumbles ${felt} times`);
    }
});
