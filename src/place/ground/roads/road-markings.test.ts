import assert from "node:assert/strict";
import test from "node:test";
import { unpack } from "./road-markings.ts";

const pack = (...v: number[]) => btoa(String.fromCharCode(...new Uint8Array(new Int16Array(v).buffer)));

test("every mark in the packed list comes back, in metres", () => {
  assert.deepEqual(unpack(pack(1, 12, 450, 0, 2, 0, 0, 12800, 6400, 7, 190, 0, 3, 2, 100, 200, 100, 560)), [
    {
      kind: 1,
      wide: 0.12,
      from: 4.5,
      say: 0,
      at: [
        [0, 0],
        [128, 64],
      ],
    },
    {
      kind: 7,
      wide: 1.9,
      from: 0,
      say: 3,
      at: [
        [1, 2],
        [1, 5.6],
      ],
    },
  ]);
});
test("a block without marks gives none", () => assert.deepEqual(unpack(""), []));
