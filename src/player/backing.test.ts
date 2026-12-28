import assert from "node:assert/strict";
import { test } from "node:test";
import { backing, heading, looksBack } from "./backing.ts";
import { parked, roll, rowOn, rows, type Vehicle } from "./move.ts";

const DT = 1 / 60,
  back = { hand: false, ahead: -1, side: 0, go: 0, brake: 1, hurry: false, look: 0 },
  backs = (id: Vehicle, seconds: number, side = 0) => {
    const m = parked(),
      turns: number[] = [];
    for (let t = 0; t < seconds; t += DT) {
      const was = m.face;
      roll(rowOn(id, null), m, { ...back, side }, { slope: 0, most: Infinity }, DT);
      turns.push(Math.sign(Math.round(Math.sin(m.face - was) * 1e5)));
    }
    return { v: m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face), turns: new Set(turns.filter(Boolean)) };
  };
const all = (Object.keys(rows) as (keyof typeof rows)[]).filter((id): id is Vehicle => id !== "walk");
test("everything with an engine is near its top speed backwards within four seconds", () => {
  const slow = all.flatMap((id) => {
    const top = rows[id].engine?.back;
    return top && -backs(id, 4).v < top * 0.8 ? [`${id} ${backs(id, 4).v.toFixed(1)} of ${top}`] : [];
  });
  assert.deepEqual(slow, []);
});
test("backwards, the same side of the stick turns every vehicle the same way from start to end", () => {
  assert.deepEqual(
    all.filter((id) => [...backs(id, 4, 1).turns].join() !== "1"),
    [],
  );
});
test("the view turns round after a moment of backing, not at once, and returns when he drives on", () => {
  let since = 0;
  for (let t = 0; t < 0.5; t += DT) since = backing(since, -2, DT);
  assert.equal(looksBack(since), 0);
  for (let t = 0; t < 0.5; t += DT) since = backing(since, -2, DT);
  assert.equal(looksBack(since), Math.PI);
  assert.equal(looksBack(backing(since, 0, DT)), Math.PI);
  assert.equal(looksBack(backing(since, 1, DT)), 0);
});
test("a slide backwards does not pull the view to where the vehicle goes", () => {
  assert.ok(Math.abs(heading(-3, 0.1, 0)) < 0.1);
  assert.ok(Math.abs(heading(3, 0.1, 0)) < 0.1);
});
