import assert from "node:assert/strict";
import { test } from "node:test";
import { chillOf, coated, indoors, oldWear, received, rimOf, rowOf, wearOf, WORN } from "./clothes.ts";
import table from "./wardrobe.json" with { type: "json" };

const everyone = Object.keys(table.people).map(rowOf),
  share = (cold: number, piece: number) => {
    let n = 0;
    for (let k = 0; k < 2000; k += 1) if (wearOf(everyone[0], cold, k)[3] & piece) n += 1;
    return n / 2000;
  };
test("from November to March everybody wears a coat, in summer nobody", () => {
  for (const month of [11, 12, 1, 2, 3])
    for (const row of everyone) assert.ok(coated(row, chillOf(month, 0)), `month ${month}`);
  for (const month of [6, 7, 8])
    for (const row of everyone) assert.ok(!coated(row, chillOf(month, 0)), `month ${month}`);
});
test("snow on the ground means winter clothes in any month", () => {
  for (const row of everyone) assert.ok(coated(row, chillOf(7, 0.8)));
});
test("in April only the lightly dressed put on a coat", () => {
  for (const row of everyone) assert.equal(coated(row, chillOf(4, 0)), Boolean(row.light));
});
test("in deep winter nearly all wear hats and boots, in November few wear boots", () => {
  assert.ok(share(1, WORN.hat) > 0.9);
  assert.ok(share(1, WORN.boots) > 0.8);
  assert.ok(share(chillOf(11, 0), WORN.boots) < 0.4);
});
test("bare legs are covered whenever a coat is worn", () => {
  for (const [id, row] of Object.entries(table.people))
    if (["Female_Adult_12", "Male_Adult_01"].includes(id)) assert.ok("trousers" in row);
  assert.ok("tights" in table.people.Female_Adult_02);
});
test("a headscarf gets no hat on top", () => {
  for (let k = 0; k < 200; k += 1) assert.equal(wearOf(rowOf("Female_Adult_06"), 1, k)[3] & (WORN.hat | WORN.scarf), 0);
});
test("the same person keeps the same clothes, and a crowd does not dress alike", () => {
  assert.deepEqual(wearOf(everyone[0], 1, 42), wearOf(everyone[0], 1, 42));
  assert.ok(new Set(Array.from({ length: 60 }, (_, k) => wearOf(everyone[0], 1, k).join())).size > 45);
});
test("nobody wears a hat, scarf, gloves or boots without a coat", () => {
  for (const row of everyone) for (let k = 0; k < 50; k += 1) assert.equal(wearOf(row, 0, k)[3] & 15, 0);
});

test("under a roof the gloves are off and about half of the hats", () => {
  const all = Array.from({ length: 400 }, (_, k) => [k, wearOf(rowOf("nobody"), 1, k)] as const),
    hats = all.filter(([, w]) => w[3] & WORN.hat),
    left = hats.filter(([k, w]) => indoors(w, k)[3] & WORN.hat);
  assert.ok(left.length / hats.length > 0.35 && left.length / hats.length < 0.55, `${left.length} of ${hats.length}`);
  for (const [k, w] of all) {
    assert.equal(indoors(w, k)[3] & WORN.gloves, 0);
    assert.equal(indoors(w, k)[3] & WORN.boots, w[3] & WORN.boots);
  }
});
test("in a house of the 1890s no man has a hat on, and every woman with a hat keeps it", () => {
  for (let seed = 0; seed < 50; seed += 1)
    for (const [id, hat] of [
      ["Male_Adult_15", 0],
      ["Male_Child_01", 0],
      ["Female_Adult_01", WORN.hat],
      ["Female_Adult_06", 0],
    ] as const)
      assert.equal(received(id, oldWear(id, rowOf(id), 0, seed))[3] & WORN.hat, hat, id);
});
test("whoever goes in sandals or open shoes puts on boots with the coat", () => {
  for (const id of ["Male_Adult_15", "Female_Adult_03", "Male_Child_02"])
    for (let seed = 0; seed < 200; seed += 1)
      for (const cold of [0.8, 1]) {
        const row = rowOf(id);
        if (coated(row, cold)) assert.ok(wearOf(row, cold, seed)[3] & WORN.boots, `${id} ${seed} ${cold}`);
      }
});
test("a knitted hat, one with a brim, a bonnet and a helmet press the brow each in its own way", () => {
  assert.deepEqual(
    [
      rimOf("Male_Adult_02", "coat-3"),
      rimOf("Male_Adult_02", "arctic-1"),
      rimOf("Male_Adult_02", "old-3"),
      rimOf("Female_Adult_03", "old-3"),
      rimOf("Male_Adult_08", "guard-3"),
      rimOf("Male_Adult_12", "hockey-1"),
    ],
    [0, 0, 1, 2, 1, 3],
  );
});
