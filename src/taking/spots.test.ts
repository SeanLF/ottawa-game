import assert from "node:assert/strict";
import { test } from "node:test";
import { roomy, spots } from "./spots.ts";
import type { Stand } from "./stands.ts";
import { rides } from "./taking.ts";

const kinds = ["bench", "seat_back", "picnic", "flag", "ring", "table_long", "picnic_way"], city: Stand[] = Array.from({ length: 3600 }, (_, k) => ({ kind: kinds[(k * 5) % kinds.length], x: (k % 60) * 14 - 420, y: Math.floor(k / 60) * 14 - 420, face: k, seed: k * 37, city: [1, 2, 0, 0, 1, 2, 2][(k * 5) % kinds.length] }));
const look = (by: readonly string[], x: number, y: number, far: number) => city.filter((s) => by.includes(s.kind) && Math.hypot(s.x - x, s.y - y) < far), here = { x: 3, y: 5 };
test("on a walk of three hundred metres he meets every kind, and what needs snow only when snow lies", () => {
  for (const dream of [false, true]) {
    const met = (snow: number) => { const all = spots(look); return new Set(Array.from({ length: 16 }, (_, k) => all({ x: k * 20 - 150, y: 5 }, snow, dream)).flat().map((s) => s.kind)); }, winter = met(1), summer = met(0);
    for (const [kind, { needs }] of Object.entries(rides.spots)) { assert.ok(winter.has(kind), `${kind} ${dream}`); assert.equal(summer.has(kind), !needs, kind); }
  }
});
test("it stands at the same place whichever way he comes", () => {
  const near = spots(look)(here, 1, false), walked = spots(look);
  for (let x = -200; x < 0; x += 20) walked({ x, y: 30 }, 1, false);
  assert.deepEqual(walked(here, 1, false), near);
});
test("each kind keeps its distance from the next of its kind", () => {
  const all = spots(look)(here, 1, false);
  for (const [kind, { every }] of Object.entries(rides.spots)) assert.ok(all.filter((s) => s.kind === kind).length <= Math.ceil((rides.stands.room * 2.6) / every + 1) ** 2, kind);
});
test("no two of them stand in each other", () => {
  const all = spots(look)(here, 1, false);
  for (const [k, a] of all.entries()) for (const b of all.slice(k + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= (a.long + b.long) / 2, `${a.key} ${b.key}`);
});
test("a long one needs room at both ends", () => {
  const one = { key: "", kind: "dogsled", model: "dogsled", x: 0, y: 0, face: 0, long: 3 };
  assert.ok(roomy(one, () => true));
  assert.ok(!roomy(one, (x) => x < 1));
});
test("every ride that stands somewhere can be taken", () => { for (const [kind, { dream }] of Object.entries(rides.spots)) for (const model of [kind, dream ?? kind]) assert.ok(model in rides.takes, model); });
