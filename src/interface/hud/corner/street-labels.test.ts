import assert from "node:assert/strict";
import { test } from "node:test";
import { along, anchorsOn, around, folded, lettersOf, room } from "./street-labels.ts";

const measure = (text: string): number => text.length * 6,
  word = lettersOf("Bank Street", 11, 0, measure);
test("a street's name reads from left to right whichever way the street was drawn", () => {
  for (const line of [
    [0, 0, 200, 0],
    [200, 0, 0, 0],
  ]) {
    const letters = along(line, 100, word) ?? [];
    assert.equal(letters.map(({ text }) => text).join(""), "Bank Street");
    for (let k = 1; k < letters.length; k += 1) assert.ok(letters[k].x > letters[k - 1].x);
    assert.ok(Math.abs(Math.sin(letters[0].turn)) < 1e-9 && Math.cos(letters[0].turn) > 0);
  }
});
test("letters follow a bend, and a corner too sharp to read gets no name", () => {
  const soft = along([0, 0, 50, 0, 100, 20, 150, 60], 75, word);
  assert.ok(soft && soft[0].turn < soft[soft.length - 1].turn);
  assert.equal(along([0, 0, 60, 0, 60, 90], 60, word), null);
});
test("a name stands inside its street and comes again on a long one", () => {
  for (const length of [70, 200, 900]) {
    const all = anchorsOn(length, 66, 11, false);
    assert.ok(all.length >= 1);
    for (const at of all) assert.ok(at >= 33 && at <= length - 33);
  }
  assert.ok(anchorsOn(900, 66, 11, false).length > 2);
  assert.deepEqual(anchorsOn(60, 66, 11, false), []);
});
test("a long name is folded into lines of like length", () => {
  const lines = folded("Canadian Museum of Nature", 88, measure);
  assert.equal(lines.join(" "), "Canadian Museum of Nature");
  assert.equal(lines.length, 2);
  const letters = around("National War Memorial", 50, 50, { size: 11, apart: 0, most: 8 }, measure);
  assert.ok(new Set(letters.map(({ y }) => y)).size > 1);
  assert.ok(Math.abs(letters.reduce((n, { y }) => n + y - 50, 0)) < 200);
});
test("two names never lie on each other", () => {
  const fits = room(),
    at = (x: number) => around("Mall", x, 20, { size: 11, apart: 0, most: 8 }, measure);
  assert.equal(fits("a", at(50), 11), true);
  assert.equal(fits("b", at(55), 11), false);
  assert.equal(fits("c", at(120), 11), true);
  assert.equal(fits("c", at(200), 11), false);
});
