import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry } from "three";
import { backed } from "./printed-faces.ts";

const PAINT = 0,
  PRINT = 11,
  SNOW = 13,
  BROWN = [0.4, 0.3, 0.2],
  STONE = [0.7, 0.6, 0.6],
  WHITE = [1, 1, 1];
const made = (rows: [at: number[], normal: number[], tone: number[], code: number][]) => {
  const g = new BufferGeometry(),
    put = (name: string, size: number, pick: (r: (typeof rows)[number]) => number[]) =>
      g.setAttribute(name, new BufferAttribute(Float32Array.from(rows.flatMap(pick)), size));
  put("position", 3, (r) => r[0]);
  put("normal", 3, (r) => r[1]);
  put("dye", 4, (r) => [...r[2], (r[3] * 16 + 8) / 255]);
  return g;
};
const toneOf = (g: BufferGeometry, k: number) => {
  const d = g.getAttribute("dye");
  return [d.getX(k), d.getY(k), d.getZ(k)].map((v) => Math.round(v * 100) / 100);
};
test("letters without a plate take the colour of what they lie on", () => {
  const up = [0, 1, 0],
    g = backed(
      made([
        [[0.3, 0.5245, 0.2], up, BROWN, PAINT],
        [[0.29, 0.5, 0.06], up, STONE, PAINT],
        [[0.29, 0.5234, 0.05], up, [0.9, 0.9, 0.95], SNOW],
        [[0.29, 0.515, 0.05], [1, 0, 0], STONE, PAINT],
        [[0.29, 0.5235, 0.05], up, WHITE, PRINT],
      ]),
    );
  assert.deepEqual(toneOf(g, 4), BROWN);
});
test("a plate that has its own colour, or nothing behind it, stays as it is", () => {
  const up = [0, 1, 0],
    g = backed(
      made([
        [[0, 0, 0], up, STONE, PAINT],
        [[0, 0.01, 0], up, BROWN, PRINT],
        [[0, 0.5, 0], up, WHITE, PRINT],
      ]),
    );
  assert.deepEqual([toneOf(g, 1), toneOf(g, 2)], [BROWN, WHITE]);
});
