import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../../../base/core/angle-wrap.ts";
import { placed } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { PLATE, type Plate, platesOf, ROOM, sights } from "./plaques.ts";

const h = HALLS.find((one) => one.id === "centre") as (typeof HALLS)[number],
  room = h.rooms.find((r) => r.id === "deck") as (typeof h.rooms)[number],
  plates = platesOf(h, room),
  panes = h.windows.filter((w) => w.room === "deck");
const under = (p: Plate): (typeof panes)[number] | undefined =>
  panes.find((w) => w.side === p.side && Math.abs(w.at - p.along) <= w.half - PLATE / 2 + 1e-6);

test("every sight has one plate, wholly under a window, and every window has at least one", () => {
  assert.equal(plates.length, sights.length);
  for (const p of plates) assert.ok(under(p), `${p.en} hangs beside its window`);
  for (const w of panes)
    assert.ok(
      plates.some((p) => under(p) === w),
      `nothing under ${w.side} ${w.at}`,
    );
});
test("no plate lies on another", () => {
  for (const [k, p] of plates.entries())
    for (const q of plates.slice(k + 1))
      assert.ok(p.side !== q.side || Math.abs(p.along - q.along) >= ROOM - 1e-6, `${p.en} on ${q.en}`);
});
test("who stands before a plate and looks out sees what it says, not something beside it", () => {
  const { own } = placed(h),
    [x0, y0, x1, y1] = room.box,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2;
  for (const p of plates) {
    const at = { front: [p.along, y0], back: [p.along, y1], left: [x0, p.along], right: [x1, p.along] }[p.side],
      [sx, sy] = own(...(sights.find((s) => s.en === p.en)?.at ?? [0, 0])),
      a = Math.atan2(at[1] - my, at[0] - mx),
      b = Math.atan2(sy - my, sx - mx),
      off = (Math.abs(wrap(a - b)) * 180) / Math.PI;
    assert.ok(off < 14, `${p.en}: ${off.toFixed(0)} degrees`);
  }
});
