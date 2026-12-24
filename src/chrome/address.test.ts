import assert from "node:assert/strict";
import { test } from "node:test";
import { homes, type Row } from "./address.ts";

const rows: Row[] = [["MacLaren Street", ["283", 1, 1, "287", 2, 2, "289A", 3, 3]], ["Laurier Avenue West", ["110", 5, 5, "112", 6, 6]], ["Laurier Avenue East", ["55", 7, 7]], ["O'Connor Street", ["240", 8, 8]]];
const names = (text: string) => homes(rows, text).map((h) => h.name);
test("typing an address finds the house, however it is written", () => {
  assert.equal(names("287 maclaren")[0], "287 MacLaren Street");
  assert.equal(names("287 MacLaren St")[0], "287 MacLaren Street");
  assert.equal(names("289 maclaren")[0], "289A MacLaren Street");
  assert.equal(names("110 laurier ave w")[0], "110 Laurier Avenue West");
  assert.equal(names("240 oconnor")[0], "240 O'Connor Street");
});
test("a number that does not exist gives the nearest house, and a street name alone gives none", () => {
  assert.equal(names("285 maclaren")[0].endsWith("MacLaren Street"), true);
  assert.deepEqual(names("maclaren"), []);
  assert.deepEqual(names("9000 maclaren"), []);
});
