import assert from "node:assert/strict";
import { test } from "node:test";
import { about } from "../../place/street/daily-schedule/calendar.ts";
import { margin } from "../../place/street/daily-schedule/closing-times.ts";
import { table } from "../../place/street/daily-schedule/schedule-schema.ts";
import type { Style } from "./catalog.ts";
import { street } from "./facade-layout.ts";
import { packed } from "./shops.ts";

const row = { rhythm: "repeat", picks: [{ part: "Shopfront", weight: 1, plants: 0 }] },
  styles = [{ bay: [3, 4], eave: 0.6, rows: { ground: row, middle: row, top: row } }] as unknown as Style[];
const roomIn = (packedFoot: number): number => {
  const f = Math.fround(packedFoot) + 0.005;
  return Math.floor((f - Math.floor(f)) * 16);
};
test("a restaurant front and its far wall stay open at 20:00", () => {
  const day = about({ year: 2026, month: 10, day: 14 }),
    restaurant = table.rooms.find((r) => r.name === "restaurant"),
    far = packed(0, restaurant?.room ?? 0, 0),
    wall = { ax: 0, ay: 0, bx: 8, by: 0, from: 0, to: 8, base: 0, ground: 0, seed: 1.5, at: 0, roomAt: () => far },
    front = street(styles, wall, () => false).find((p) => p.part === "Shopfront");
  assert.ok(front);
  const frontRoom = table.rooms.find((r) => r.room === roomIn(front.room ?? 0)),
    farRoom = table.rooms.find((r) => r.room === roomIn(far));
  assert.ok(frontRoom);
  assert.ok(farRoom);
  assert.equal(margin(frontRoom, day, 20) > 0, margin(farRoom, day, 20) > 0);
  assert.ok(margin(frontRoom, day, 20) > 0);
});
