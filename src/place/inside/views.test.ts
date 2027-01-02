import assert from "node:assert/strict";
import { test } from "node:test";
import { doorsOf, heightOf, placed } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { viewsOf } from "./views.ts";

const SKIN = 0.05;
for (const h of HALLS)
  if (h.views.length)
    test(`${h.name}: each wall of glass shows the city in line with the doors beside it, over all its clear windows`, () => {
      const { page, own } = placed(h);
      for (const [k, { o, sees }] of viewsOf(h).entries()) {
        const v = h.views[k],
          along = v.turn % 180 === 90,
          doors = doorsOf(h).filter(
            (d) => (d.turn + 180) % 360 === v.turn && Math.abs(d.at[along ? 1 : 0] - v.at[along ? 1 : 0]) < SKIN,
          ),
          z = h.street + heightOf(h, v.level);
        assert.ok(v.corner || doors.length > 0, "no door stands in it");
        const [x, y] = own(o.at[0] + o.out[0], o.at[1] + o.out[1]);
        const out = along ? [0, v.turn === 90 ? 1 : -1] : [v.turn === 0 ? 1 : -1, 0];
        assert.ok(Math.hypot(x - v.at[0] - out[0], y - v.at[1] - out[1]) < 0.01, "it looks into the house");
        const near: [number, number] = v.corner
          ? [v.at[0] - out[0] * 2, v.at[1] - out[1] * 2]
          : [v.at[0] + (along ? 1 : 0), v.at[1] + (v.turn === 90 ? -2 : 2)];
        assert.ok(sees(...page(near), z));
        assert.ok(!sees(...page(near), z - 4), "he sees it through the floor");
        assert.ok(!sees(...page([v.at[0] + out[0], v.at[1] + out[1]]), z));
        const side = { 90: "back", 270: "front", 0: "right", 180: "left" }[v.turn],
          foot = (id: string): number => heightOf(h, h.rooms.find((r) => r.id === id)?.level ?? 0),
          wall = h.windows.filter((w) => w.clear && w.side === side);
        assert.ok(wall.length > 0);
        for (const w of wall)
          assert.ok(
            Math.abs(w.at - v.at[along ? 0 : 1]) + w.half <= v.half &&
              w.sill + foot(w.room) >= v.low &&
              w.sill + foot(w.room) + w.straight <= v.high,
            `the window at ${w.at} shows nothing`,
          );
      }
    });
