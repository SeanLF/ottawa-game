import assert from "node:assert/strict";
import { test } from "node:test";
import { cells } from "./spatial-hash-cells.ts";

const names = (c: ReturnType<typeof cells<{ name: string }>>, i: number, j: number): string[] => {
  const out: string[] = [];
  for (let q = c.first(i, j); q >= 0; q = c.next(q)) out.push(c.all[q].name);
  return out;
};

test("a cell gives back exactly what was laid in it, in that order, also when far cells share a slot", () => {
  const c = cells(5, () => ({ name: "" })),
    want = new Map<string, string[]>();
  for (let k = 0; k < 9000; k += 1) {
    const i = ((k * 37) % 151) - 75,
      j = ((k * 91) % 163) - 81;
    c.add(i * 5 + 1, j * 5 + 4).name = `${k}`;
    want.set(`${i},${j}`, [...(want.get(`${i},${j}`) ?? []), `${k}`]);
  }
  for (let i = -76; i <= 76; i += 1)
    for (let j = -82; j <= 82; j += 1) assert.deepEqual(names(c, i, j), want.get(`${i},${j}`) ?? []);
});
test("after clearing only the new frame is found, in the same pieces", () => {
  const c = cells(5, () => ({ name: "" }));
  for (const name of ["a", "b", "c"]) c.add(2, 2).name = name;
  const old = c.all[0];
  c.clear();
  assert.deepEqual(names(c, 0, 0), []);
  c.add(2, 2).name = "d";
  assert.deepEqual(names(c, 0, 0), ["d"]);
  assert.equal(c.all[0], old);
});
