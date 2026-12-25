import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "../register.ts";
import { aside, type Chase, duty, gripped, post, sees } from "./chase.ts";

const rules = register.wanted.numbers as unknown as Chase, me = { x: 0, y: 0 }, open = () => false;
test("an officer sees him down the street, but not through a house nor from too far off", () => {
  const house = (x: number, y: number) => x > 10 && x < 14 && Math.abs(y) < 5;
  assert.ok(sees({ x: 30, y: 0 }, me, rules.eyes, open));
  assert.ok(!sees({ x: 30, y: 0 }, me, rules.eyes, house));
  assert.ok(sees({ x: 30, y: 20 }, me, rules.eyes, house));
  assert.ok(!sees({ x: rules.eyes + 5, y: 0 }, me, rules.eyes, open));
});
test("at one leaf the officer walks and calls in turn, from two on he runs, and near enough he lays a hand on the shoulder", () => {
  const at = (leaves: number, far: number, t: number, seen = true) => duty({ leaves, far, since: 0, t, sees: seen }, rules).does, does = new Set(Array.from({ length: 80 }, (_, k) => at(1, 30, k / 10)));
  assert.deepEqual([...does].sort(), ["hails", "walks"]);
  assert.equal(at(1, 30, 0), "hails");
  assert.ok(Array.from({ length: 80 }, (_, k) => at(1, 30, k / 10, false)).every((d) => d === "walks"));
  assert.equal(at(3, 30, 0), "runs");
  assert.equal(at(1, rules.holds - 0.1, 9), "catches");
  assert.notEqual(at(1, rules.holds - 0.1, 9, false), "catches");
});
test("on foot he can be outrun, at a walk he cannot, and nobody runs as fast as a bike", () => { assert.ok(rules.walks < 2 && rules.runs > 3 && rules.runs < 4.4); });
test("a hand on the shoulder holds only while he is slow", () => {
  assert.equal(gripped(null, true, 0.5, 7, rules), 7);
  assert.equal(gripped(7, true, 0.5, 7.2, rules), 7);
  assert.equal(gripped(7, true, rules.escapes + 1, 7.3, rules), null);
  assert.equal(gripped(7, false, 0, 7.3, rules), null);
});
test("the first officer comes from ahead, the next one from the other end of the street", () => {
  const ends = [{ x: 55, y: 0 }, { x: -55, y: 0 }, { x: 6, y: 0 }, { x: 200, y: 0 }], first = post(ends, me, 0, rules.arrives, []);
  assert.equal(first, ends[0]);
  assert.equal(post(ends, me, 0, rules.arrives, first ? [first] : []), ends[1]);
  assert.equal(post(ends.slice(2), me, 0, rules.arrives, []), null);
});
test("an arrow shows the side of an officer who is out of the picture", () => {
  assert.equal(aside(me, 0, { x: 20, y: 1 }, 0.7), null);
  assert.ok((aside(me, 0, { x: 0, y: 20 }, 0.7) ?? 0) < -1.5);
  assert.ok((aside(me, 0, { x: -5, y: -20 }, 0.7) ?? 0) > 1.5);
});
