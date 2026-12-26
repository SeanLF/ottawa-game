import assert from "node:assert/strict";
import { test } from "node:test";
import bank from "../sound/bank.json" with { type: "json" };
import { DRUMS, handAt, STICKS, STRIKES } from "./hold.ts";
import { beatAt, marchOf, meets, nowOf, pieces, placeAt, stand, table, wayOf } from "./ranks.ts";
import { dueOf, idle, turned } from "./when.ts";
import { minds } from "./watching.ts";
import shows from "../events/shows.json" with { type: "json" };

const MEMORIAL = { x: 87.407, y: 342.872 }, near = (a: number, b: number, by: number, says?: string): void => { assert.ok(Math.abs(a - b) <= by, `${says ?? ""} ${a} is not ${b}`); };
const marches = Object.entries(table.ways).map(([name, way]) => [name, marchOf(way)] as const);

test("nobody of the band comes within 80 metres of the War Memorial, on any way", () => {
  for (const [name, march] of marches) for (let t = 0; t < march.over; t += 1) for (const p of table.people) { const at = stand(march, nowOf(march, t), p); assert.ok(Math.hypot(at.x - MEMORIAL.x, at.y - MEMORIAL.y) >= 80, `${name} after ${t} s`); }
});
test("a way has no gap and no kink, bends included", () => {
  for (const [name, { way }] of marches) for (let s = 0.1; s < way.long + 5; s += 0.1) { const a = placeAt(way, s - 0.1, 0), b = placeAt(way, s, 0); near(Math.hypot(b.x - a.x, b.y - a.y), 0.1, 0.002, `${name} at ${s.toFixed(1)}`); near(Math.cos(b.face - a.face), 1, 0.001, name); }
});
test("in a bend the inner one makes shorter paces than the outer one, and they stay side by side", () => {
  const way = wayOf([[0, 0], [30, 0], [30, 30]], 9), left = placeAt(way, 30 - 9 + 7, 1.95), right = placeAt(way, 30 - 9 + 7, -1.95);
  assert.ok(left.pace < 0.85 && right.pace > 1.15);
  near(Math.hypot(left.x - right.x, left.y - right.y), 3.9, 1e-6);
});
test("a foot comes down on every beat of the recordings, with no jump between two of them", () => {
  let gone = 0, from = 0;
  for (const p of [...pieces, ...pieces]) { for (const [k, t] of p.beats.entries()) near(beatAt(pieces, from + t + 1e-6).beats, gone + k, 1e-3, p.clip); gone += p.beats.length; from += p.lasts; }
  for (let t = 0.02, was = beatAt(pieces, 0).beats; t < 240; t += 0.02) { const { beats } = beatAt(pieces, t); assert.ok(beats >= was && beats - was < 0.05, `at ${t.toFixed(2)}`); was = beats; }
});
test("they stand for the rolls, step off with the left foot, make an even number of paces and stand again", () => {
  for (const [name, march] of marches) {
    assert.equal(march.paces % 2, 0);
    assert.equal(table.stands % 2, 0);
    const before = nowOf(march, pieces[0].beats[table.stands - 1]), after = nowOf(march, march.halts + 1);
    assert.deepEqual([before.along, before.walks, before.plays], [0, 0, true], name);
    near(after.along, march.paces * table.step, 1e-6, name);
    assert.equal(after.walks, 0);
    assert.ok(march.quiet >= march.halts && !nowOf(march, march.quiet + 1).plays);
  }
});
test("every beat carries all of them one pace on, whatever the beat of the hand that plays", () => {
  const [, march] = marches[0];
  for (let k = 12; k < 100; k += 1) near(nowOf(march, pieces[0].beats[k + 1]).along - nowOf(march, pieces[0].beats[k]).along, table.step, 1e-6);
});
test("the sticks lie on the skin when they strike, and above it in between", () => {
  for (const does of ["side", "tenor", "bass"] as const) for (const side of [1, -1] as const) {
    const { every, left, right } = STRIKES[does], { at, deep } = DRUMS[does], tip = (beat: number) => { const { spot, way } = handAt(does, side, beat)!; return spot.map((q, k) => q + way![k] * STICKS[does].long); };
    const off = (beat: number): number => { const [x, y] = tip(beat); return does === "bass" ? Math.abs(x) - deep / 2 : y - at[1]; }, hits = side > 0 ? left : right;
    for (let b = hits; b < 4; b += every) { near(off(b), 0.02, 0.05, `${does} strikes at ${b}`); assert.ok(off((b + every / 2) % 4) > off(b) + 0.08, `${does} lifts after ${b}`); }
  }
});
test("no two of them stand in one place, and everybody has a neighbour at arm's length or more", () => {
  for (const [k, a] of table.people.entries()) for (const b of table.people.slice(k + 1)) assert.ok(Math.hypot((a.rank - b.rank) * table.ranks, (a.file - b.file) * table.files) > 1.2);
});
test("they come in summer at eleven and four when it is dry, and to LeBreton on Canada Day", () => {
  const at = (month: number, hour: number, day = 12, wet = 0) => dueOf({ month, hour, day, wet });
  assert.deepEqual([at(7, 11), at(6, 16.5), at(8, 11.9)], ["hill", "hill", "hill"]);
  assert.deepEqual([at(5, 11), at(9, 16), at(7, 12), at(7, 10.9), at(7, 11, 12, 0.6)], [null, null, null, null, null]);
  assert.equal(at(7, 11, 1), "lebreton");
});
test("they fall in and out only where he does not see it, and rest in between", () => {
  const go = { due: "hill", over: 100, wet: false };
  assert.equal(turned(idle(), 1, { ...go, sees: true }).way, null);
  const on = turned(idle(), 1, { ...go, sees: false });
  assert.equal(on.way, "hill");
  assert.equal(turned({ ...on, since: 200 }, 1, { ...go, sees: true }).way, "hill");
  const off = turned({ ...on, since: 200 }, 1, { ...go, sees: false });
  assert.equal(off.way, null);
  assert.equal(turned(off, 1, { ...go, sees: false }).way, null);
  assert.equal(turned(off, table.rests + 1, { ...go, sees: false }).way, "hill");
});
test("people stop beside the band, never in the lane before it", () => {
  const band = { x: 0, y: 0, face: 0, half: 5, quiet: false };
  assert.equal(minds(band, { x: 12, y: 0 }, 0.1), null);
  assert.equal(minds(band, { x: 3, y: 9 }, 0.1), "stand");
  assert.equal(minds({ ...band, quiet: true }, { x: 3, y: -9 }, 0.1), "claps");
  assert.equal(minds(band, { x: 3, y: 60 }, 0.1), null);
});
test("the tunes are in the bank with their source and a free licence", () => {
  for (const { clip } of pieces) { const row = bank.find((b) => b.id === clip); assert.ok(row && /^Public domain|^CC/.test(row.licence) && row.from.startsWith("https://"), clip); }
});
test("whoever comes by the search has them march toward him, near enough to see and not past him yet", () => {
  const hill = marchOf(table.ways.hill), [x, y, look] = shows.found.find((e) => e.id === "pipes")!.see, t = meets(hill, { x, y }), p = stand(hill, nowOf(hill, t), { rank: 0, file: 0 }), far = Math.hypot(p.x - x, p.y - y);
  assert.ok(far > 35 && far < 56, `${far}`);
  assert.ok(((p.x - x) * Math.cos(look) + (p.y - y) * Math.sin(look)) / far > 0.85, "he looks at them");
  assert.ok(hill.halts - t > 25, `${hill.halts - t} s of marching left`);
  assert.equal(meets(hill, { x: 5000, y: 0 }), 0);
});
