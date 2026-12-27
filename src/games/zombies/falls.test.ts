import assert from "node:assert/strict";
import { test } from "node:test";
import { fallen, lamed, type Shot } from "./falls.ts";

const shot: Shot = { way: Math.PI, face: 0, push: 1, far: 12, head: false, heavy: false, room: true, lot: 0 },
  lots = Array.from({ length: 40 }, (_, k) => k / 40),
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  ways = Array.from({ length: 24 }, (_, k) => (k / 24) * Math.PI * 2);
/** The way the body goes over, by the act and where it looks. */
const over = ({ act, face }: ReturnType<typeof fallen>) =>
  ["backs", "whirls", "flung"].includes(act) ? face + Math.PI : face;
test("it falls the way the shot went, or sinks down before it, and never towards the gun otherwise", () => {
  for (const way of ways)
    for (const lot of lots) {
      const f = fallen({ ...shot, way, lot });
      if (f.act !== "kneels") assert.ok(Math.abs(wrap(over(f) - way)) < 1.4, `${way} ${f.act}`);
    }
});
test("a load of shot from near throws it back, from afar or with a wall behind it does not", () => {
  assert.equal(fallen({ ...shot, push: 6, far: 4 }).act, "flung");
  for (const other of [{ far: 20 }, { room: false }, { heavy: true }])
    assert.notEqual(fallen({ ...shot, push: 6, far: 4, ...other }).act, "flung");
});
test("there are at least three ways to fall from the front, and two from behind", () => {
  assert.ok(new Set(lots.map((lot) => fallen({ ...shot, lot }).act)).size >= 3);
  assert.ok(new Set(lots.map((lot) => fallen({ ...shot, way: 0, lot }).act)).size >= 2);
});
test("one bullet in the leg makes it limp, two make it crawl", () => {
  assert.deepEqual([0, 1, 2, 5].map(lamed), ["whole", "limps", "crawls", "crawls"]);
});
