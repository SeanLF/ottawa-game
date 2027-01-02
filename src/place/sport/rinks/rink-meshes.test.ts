import assert from "node:assert/strict";
import { test } from "node:test";
import { frameOf, gateOf, loopOf, outward, type Point, pointOn } from "./loop-paths.ts";
import places from "./places.json" with { type: "json" };
import rules from "./rinks.json" with { type: "json" };

test("no two rinks lie on each other, and no hut stands on another rink's ice", () => {
  const all = places.map((p) => ({ ...p, loop: loopOf(p.ring as Point[]) }));
  for (const a of all)
    for (const b of all)
      if (a !== b) {
        const [hut, deep] = [a.kind === "court" ? rules.hut.court : rules.hut.other, rules.hut.back],
          s = gateOf(
            a.loop,
            frameOf(a.loop),
            0,
            () => 0,
            rules.gates[a.name as keyof typeof rules.gates] as Point | undefined,
          ),
          [x, y] = pointOn(a.loop, s),
          [nx, ny] = outward(a.loop, s),
          away = a.change === "hut" ? deep + hut[1] : 1;
        for (const o of [0, away]) {
          const px = x + nx * o,
            py = y + ny * o;
          let on = false;
          b.loop.at.forEach(([ax, ay], k) => {
            const [bx, by] = b.loop.at[(k + 1) % b.loop.at.length];
            if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) on = !on;
          });
          assert.equal(on, false, `${a.name} on ${b.name}`);
        }
      }
});
