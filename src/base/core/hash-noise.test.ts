import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chance,
  chanceAbs,
  chanceMod,
  dice,
  diceOpen,
  diceWide,
  fraction,
  grain,
  grainMod,
  hash,
  hash2,
  hash32,
  hashText,
  smooth,
  smooth2,
  smoothGrain,
  speck,
  stipple,
  toss,
} from "./hash-noise.ts";

test("the shared chance formulas keep the numbers the city was laid out with", () => {
  assert.deepEqual(
    [hash(2.3, -4.7), hash(-1.2, 0.4), hash(0, 0), hash(120.5, -37.25)],
    [0.07055380781548592, 0.07086357962907641, 0, 0.4027594983567724],
  );
  assert.deepEqual(
    [hash2(2.3, -4.7), hash2(-1.2, 0.4), hash2(0, 0), hash2(120.5, -37.25)],
    [0.07055380781548592, 0.07086357962907641, 0, 0.40275949835631764],
  );
  assert.deepEqual(
    [hash32(2.3, -4.7), hash32(-1.2, 0.4), hash32(5.5, 9.5)],
    [0.07058038251352627, 0.07089592896954855, 0.14496688278813963],
  );
  assert.deepEqual(
    [smooth(1.3, 2.7), smooth(-0.4, 5.2), smooth(0, 0), smooth(37.2, -19.8)],
    [0.39897012629897033, 0.3666897526857672, 0, 0.23423305976557643],
  );
  assert.deepEqual(
    [smooth2(1.3, 2.7), smooth2(-0.4, 5.2), smooth2(0, 0), smooth2(37.2, -19.8)],
    [0.39897012629897033, 0.3666897526846858, 0, 0.23423305976557643],
  );
  assert.deepEqual(
    [
      chance(2.3, -4.7),
      chance(-1.2, 0.4),
      chance(1.1, 2.2, 3.2),
      chance(2.3, -4.7, 0, 4.1),
      chance(3.7, 0),
      chance(7, 3, 2, 1.5),
    ],
    [
      0.3597540874980041, 0.41441768274663104, 0.847543690866587, 0.3739211956417421, 0.5416065290773986,
      0.3642701977150864,
    ],
  );
  assert.deepEqual(
    [grain(2.3, -4.7), grain(-1.2, 0.4), grain(7.1, 0)],
    [0.4207334593957057, 0.13170846206048736, 0.8963808255502954],
  );
  assert.deepEqual(
    [speck(2, 3), speck(-1.5, 4.25), speck(5, 0, 3.1)],
    [0.6601261749929108, 0.9897151831537485, 0.6813854192077997],
  );
  assert.deepEqual(
    [chanceAbs(2.3, -4.7), chanceAbs(-1, -2), chanceAbs(0, 0), chanceAbs(5.5, 9.5)],
    [0.3597540874980041, 0.9260958963823214, 0, 0.42090448181988904],
  );
  assert.deepEqual(
    [chanceMod(2.3, -4.7), chanceMod(-1.2, 0.4), chanceMod(1.1, 2.2, 3.2), chanceMod(7, 3, 2, 1.5)],
    [0.3597540874980041, 0.41441768274663104, -0.15245630913341301, 0.3642701977150864],
  );
  assert.deepEqual(
    [grainMod(2.3, -4.7), grainMod(-1.2, 0.4), grainMod(7.1)],
    [0.4207334593957057, -0.8682915379395126, -0.10361917444970459],
  );
  assert.deepEqual([toss(1, 2, 3), toss(-4.5, 7.25, 1)], [0.5767206135205925, 0.0021626686211675406]);
  assert.deepEqual([hashText("front door"), hashText(""), hashText("café")], [1529148746, 760700053, 15833895]);
  assert.deepEqual(
    [fraction(0.37, 0.8660254038), fraction(3, 0.3819660113), fraction(11, 0.6180339887)],
    [0.320429399406, 0.1458980339, 0.7983738757000003],
  );
  assert.deepEqual([stipple(1, 2, 3), stipple(-4, 5.5, 1)], [0.7533067502081394, 0.8097084274049848]);
});

test("the shared dice stream keeps its sequence", () => {
  const seven = dice(7),
    roof = dice((Math.abs(-9) % 2147483646) + 1);
  assert.deepEqual(
    Array.from({ length: 5 }, seven),
    [0.000054789707090142047, 0.9208506121862915, 0.7362390201241891, 0.9692112323684671, 0.5331824219474487],
  );
  assert.deepEqual(Array.from({ length: 3 }, roof), [0.00007826881486841888, 0.3154639766157903, 0.003054986709288781]);
  const plain = dice(7, 0);
  assert.deepEqual(
    Array.from({ length: 5 }, plain),
    [0.000054784584815979276, 0.9207645170021637, 0.2892372553652326, 0.210550923464145, 0.7293706618851845],
  );
  const open = diceOpen(7);
  assert.deepEqual(
    Array.from({ length: 5 }, open),
    [0.000054784119180202595, 0.9207645169652668, 0.2892372550342579, 0.21055092309652915, 0.729370661759163],
  );
  assert.deepEqual(
    Array.from({ length: 4 }, diceWide(92)),
    [0.27172279614023864, 0.6233133035711944, 0.8126948152203113, 0.07337256148457527],
  );
});

const oldBlend = (h: (x: number, y: number) => number, x: number, y: number): number => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
};
const softClamp = (v: number): number => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
const oldCoats = (x: number, y: number): number => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = softClamp(x - i),
    v = softClamp(y - j);
  return (
    (grain(i, j) * (1 - u) + grain(i + 1, j) * u) * (1 - v) + (grain(i, j + 1) * (1 - u) + grain(i + 1, j + 1) * u) * v
  );
};
const oldMasks = (x: number, y: number): number => {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b,
    f = u * u * (3 - 2 * u),
    g = v * v * (3 - 2 * v);
  return (
    (grain(a, b) * (1 - f) + grain(a + 1, b) * f) * (1 - g) + (grain(a, b + 1) * (1 - f) + grain(a + 1, b + 1) * f) * g
  );
};

test("the grain blend matches the old copies bit for bit", () => {
  let seed = 7;
  const next = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 200;
  };
  const edges = [0, -0, 0.5, 1, -1, 2, -2, 1e-12, -1e-12, 1e6, -1e6, Infinity, -Infinity, NaN];
  const pairs = [...edges.flatMap((x) => edges.map((y) => [x, y] as const))];
  for (let k = 0; k < 3000; k += 1) pairs.push([next(), next()]);
  for (const [x, y] of pairs) {
    const got = smoothGrain(x, y);
    assert.ok(Object.is(got, oldBlend(grain, x, y)), `blend ${x} ${y}`);
    assert.ok(Object.is(got, oldCoats(x, y)), `coats ${x} ${y}`);
    assert.ok(Object.is(got, oldMasks(x, y)), `masks ${x} ${y}`);
  }
});
