import assert from "node:assert/strict";
import { test } from "node:test";
import { homes, type Row } from "./address.ts";

const rows: Row[] = [
  ["MacLaren Street", ["283", 1, 1, "287", 1, 1, "289A", 1, 1]],
  ["Laurier Avenue West", ["110", 5, 5, "112", 1, 1]],
  ["Laurier Avenue East", ["55", 7, 7]],
  ["O'Connor Street", ["240", 8, 8]],
  ["Main Street", ["10", 9000, 0]],
  ["Main Street", ["10", 400, 0]],
  ["Mainland Avenue", ["10", 1, 0]],
  ["Boulevard Saint-Joseph", ["200", 3, 3]],
  ["Rue Camille-Deslauriers", ["7", 2, 2]],
];
const search = homes(rows),
  at = (text: string, from = { x: 0, y: 0 }) => search(text, from),
  names = (text: string) => at(text).map((h) => h.name);
test("typing an address finds the house, however it is written", () => {
  assert.equal(names("287 maclaren")[0], "287 MacLaren Street");
  assert.equal(names("287 MacLaren St")[0], "287 MacLaren Street");
  assert.equal(names("289 maclaren")[0], "289A MacLaren Street");
  assert.equal(names("110 laurier ave w")[0], "110 Laurier Avenue West");
  assert.equal(names("240 oconnor")[0], "240 O'Connor Street");
  for (const text of ["200 boul st-joseph", "200 st joseph", "200, boulevard saint joseph"])
    assert.equal(names(text)[0], "200 Boulevard Saint-Joseph", text);
  assert.equal(names("7 deslauriers")[0], "7 Rue Camille-Deslauriers");
  assert.equal(names("287 maclarne st")[0], "287 MacLaren Street");
});
test("each home stands where it is, counted from the one before", () => {
  assert.deepEqual(at("289 maclaren")[0], { name: "289A MacLaren Street", x: 3, y: 3, far: Math.hypot(3, 3) });
});
test("the same address in two towns gives the nearer first, before a street that only begins the same", () => {
  assert.deepEqual(
    at("10 main").map((h) => [h.name, h.x]),
    [
      ["10 Main Street", 400],
      ["10 Main Street", 9000],
      ["10 Mainland Avenue", 1],
    ],
  );
  assert.equal(at("10 main st", { x: 8000, y: 0 })[0].x, 9000);
});
test("a number that does not exist gives the nearest house, and a street name alone gives none", () => {
  assert.equal(names("285 maclaren")[0].endsWith("MacLaren Street"), true);
  assert.deepEqual(names("maclaren"), []);
  assert.deepEqual(names("9000 maclaren"), []);
});
