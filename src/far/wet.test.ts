import assert from "node:assert/strict";
import { test } from "node:test";
import { MARGIN, type Piece, UNIT } from "./pieces.ts";
import { surface, watered, wild } from "./wet.ts";

const at = (v: number): number => (v + MARGIN) * UNIT,
  none = new Uint16Array(),
  ROAD = 0,
  WALK = 1,
  WATER = 3;
/** A painted square of one kind, and a line of a width in metres; the builder writes half of it, in fortieths of a metre. */
const square = (kind: number, x0: number, y0: number, x1: number, y1: number): number[] =>
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y0],
    [x1, y1],
    [x0, y1],
  ].flatMap(([x, y]) => [at(x), at(y), kind, 0]);
const line = (kind: number, wide: number, x0: number, y0: number, x1: number, y1: number): number[] => [
  at(x0),
  at(y0),
  at(x1),
  at(y1),
  wide * 20,
  kind,
];
const piece = (hard: number[], lines: number[] = []): Piece => ({
  kind: "near",
  a: 0,
  b: 0,
  side: 2048,
  x: -MARGIN,
  y: -MARGIN,
  streets: 0,
  houses: 0,
  start: 0,
  top: 0,
  cells: none,
  lines: new Uint16Array(lines),
  land: none,
  tones: new Uint8Array(),
  hard: new Uint16Array(hard),
  table: none,
  trees: none,
  crowns: new Uint8Array(),
  high: new Float32Array(),
});

test("a river of the open country is water from bank to bank, and nowhere else", () => {
  const wet = watered(surface((x) => (x < 2048 ? piece(square(WATER, 100, 100, 900, 400)) : undefined)));
  assert.deepEqual(
    [
      [101, 101],
      [500, 250],
      [899, 399],
    ].map(([x, y]) => wet(x, y)),
    [true, true, true],
  );
  assert.deepEqual(
    [
      [99, 250],
      [500, 401],
      [1500, 1500],
      [3000, 250],
    ].map(([x, y]) => wet(x, y)),
    [false, false, false, false],
  );
});

test("nobody falls through a bridge of the open country: a road or a path over the water is dry", () => {
  const wet = watered(
    surface(() =>
      piece(
        [...square(WATER, 100, 100, 900, 400), ...square(WALK, 700, 100, 720, 400)],
        line(ROAD, 10, 500, 0, 500, 600),
      ),
    ),
  );
  assert.deepEqual(
    [494, 496, 504, 506, 699, 710, 721].map((x) => wet(x, 250)),
    [true, false, false, true, true, false, true],
  );
});

test("a brook is drawn as a line and is no water to swim in", () => {
  const wet = watered(surface(() => piece([], line(WATER, 3, 500, 0, 500, 600))));
  assert.equal(wet(500, 250), false);
});

test("a moose stands on grass and on a path, but in no water, on no road and in no trunk", () => {
  const one = {
      ...piece(
        [...square(WATER, 100, 100, 200, 200), ...square(WALK, 300, 100, 400, 200)],
        [...line(ROAD, 10, 500, 0, 500, 600), ...line(WALK, 2, 600, 0, 600, 600)],
      ),
      trees: new Uint16Array([at(700), at(300), 0, 0]),
    },
    free = wild(surface((x) => (x < 2048 ? one : undefined)));
  assert.deepEqual(
    [
      [50, 50],
      [600, 300],
      [702, 300],
      [150, 150],
      [350, 150],
      [503, 300],
      [700.5, 300],
      [3000, 50],
    ].map(([x, y]) => free(x, y)),
    [true, true, true, false, false, false, false, false],
  );
});
