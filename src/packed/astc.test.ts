import assert from "node:assert/strict";
import { test } from "node:test";
import { astc, levels } from "./astc.ts";

/** Reads a block as the format's description says: two colours of 8 bits a channel, and 16 weights of 3 bits from the far end. */
const read = (bytes: Uint8Array): number[][] => {
  const all = bytes.reduce((sum, v, k) => sum | (BigInt(v) << BigInt(8 * k)), 0n),
    bits = (from: number, many: number): number => Number((all >> BigInt(from)) & ((1n << BigInt(many)) - 1n)),
    ends = [0, 1, 2, 3, 4, 5].map((k) => bits(17 + 8 * k, 8));
  assert.deepEqual([bits(0, 11), bits(11, 2), bits(13, 4)], [0x53, 0, 8]);
  assert.ok(ends[1] + ends[3] + ends[5] >= ends[0] + ends[2] + ends[4], "else a reader swaps and tints the colours");
  return Array.from({ length: 16 }, (_, k) => {
    const w = [0, 1, 2].reduce((sum, q) => sum + (bits(127 - 3 * k - q, 1) << q), 0) * 9,
      t = w > 32 ? w + 1 : w;
    return [0, 1, 2].map((q) => Math.round((ends[q * 2] * (64 - t) + ends[q * 2 + 1] * t) / 64));
  });
};
const paint = (at: (k: number) => number[]): Uint8Array =>
  Uint8Array.from({ length: 64 }, (_, k) => [...at(k >> 2), 255][k & 3]);
const farthest = (from: Uint8Array): number =>
  Math.max(...read(astc(from, 4, 4)).flatMap((dot, k) => dot.map((v, q) => Math.abs(v - from[k * 4 + q]))));

test("a block of one colour, of two colours and of a slope comes back as it was, whichever end is brighter", () => {
  assert.equal(farthest(paint(() => [13, 200, 77])), 0);
  assert.ok(farthest(paint((k) => (k % 3 ? [250, 240, 10] : [5, 30, 90]))) <= 1);
  for (const way of [1, -1])
    assert.ok(farthest(paint((k) => [128 + way * (k - 8) * 6, 120 + way * (k - 8) * 5, 110 + way * (k - 8) * 4])) <= 7);
});
test("the plain picture is given back at once, because a worker would keep hundreds of them", () => {
  const plain = new Uint8Array(8 * 8 * 4);
  assert.equal(levels(plain, 8, 8).length, 4);
  assert.ok(plain.buffer.detached);
});
test("a picture brings all its smaller sizes, and black beside white mixes as light", () => {
  const all = levels(
    Uint8Array.from({ length: 8 * 4 * 4 }, (_, k) => (k % 4 === 3 || (k >> 2) % 2 ? 255 : 0)),
    8,
    4,
  );
  assert.deepEqual(
    all.map(({ width, height, data }) => [width, height, data.length]),
    [
      [8, 4, 32],
      [4, 2, 16],
      [2, 1, 16],
      [1, 1, 16],
    ],
  );
  for (const dot of read(all[1].data)) for (const v of dot) assert.ok(Math.abs(v - 188) <= 1);
});
