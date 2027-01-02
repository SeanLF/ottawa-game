import assert from "node:assert/strict";
import test from "node:test";
import { parts } from "./catalog.ts";
import { shape } from "./module-geometry.ts";

const all = [...Object.keys(parts), "Eave", "Gable"].flatMap((part) =>
  [true, false].map((plants) => {
    const g = shape(part as Parameters<typeof shape>[0], plants),
      plain = g.userData.plain as number;
    return { part, plants, plain, full: (g.index?.count ?? 0) - plain, g };
  }),
);
test("the plain form of a timber front costs at most a quarter of the full one, and none is empty", () => {
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  assert.ok(sum(all.map((s) => s.plain)) * 4 <= sum(all.map((s) => s.full)));
  for (const { part, plain, full } of all) assert.ok(plain > 0 && plain <= full, part);
});
test("seen from the street the plain form fills the same outline as the full one", () => {
  const box = (at: ArrayLike<number>, index: ArrayLike<number>, from: number, to: number) => {
    const l = [9, 9, -9, -9];
    for (let k = from; k < to; k += 1)
      for (const a of [0, 1]) {
        const v = at[index[k] * 3 + a];
        l[a] = Math.min(l[a], v);
        l[a + 2] = Math.max(l[a + 2], v);
      }
    return l;
  };
  for (const { part, plain, full, g } of all) {
    const at = g.attributes.position.array,
      index = g.index?.array ?? [],
      far = box(at, index, 0, plain),
      near = box(at, index, plain, plain + full);
    far.forEach((v, k) => assert.ok(Math.abs(v - near[k]) < 0.45, `${part} side ${k}: ${v} and ${near[k]}`));
  }
});
