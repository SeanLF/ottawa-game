import assert from "node:assert/strict";
import { test } from "node:test";
import { type Ground, lay, upright } from "./disc.ts";

const SIDE = 21;
const disc = (ground: Ground, x: number, y: number, size: number) => {
  const z = ground(x, y, 1e3),
    [nx, up, nz] = upright(ground, x, y, z),
    flat = new Float32Array(SIDE * SIDE * 3);
  for (let k = 0; k < SIDE * SIDE; k += 1) {
    const a = (((k % SIDE) / (SIDE - 1)) * 2 - 1) * size,
      b = ((Math.floor(k / SIDE) / (SIDE - 1)) * 2 - 1) * size;
    flat.set([x + a, y + b, z - (nx * a - nz * b) / up], k * 3);
  }
  const off = lay(ground, flat, SIDE, size),
    high = Array.from(off, (o, k) => flat[k * 3 + 2] + o);
  let fold = 0;
  off.forEach((o, k) => {
    if (k % SIDE) fold = Math.max(fold, Math.abs(o - off[k - 1]));
    if (k >= SIDE) fold = Math.max(fold, Math.abs(o - off[k - SIDE]));
  });
  return {
    up,
    drop: z - Math.min(...high),
    rise: Math.max(...high) - z,
    slope: fold / ((2 * size) / (SIDE - 1)),
    high,
    flat,
  };
};
const lands: Record<string, Ground> = {
  bridge: (x) => (x < 0 ? 58.5 : 42),
  "canal edge": (x, y) => (x + y * 0.3 < 0 ? 70 : 67.4),
  "wall foot": (x) => (x < 0 ? 60 : 64),
  kerb: (x) => (x < 0 ? 70.15 : 70),
  stairs: (x) => 70 + Math.floor(x / 0.34) * 0.16,
};
for (const [name, ground] of Object.entries(lands))
  test(`the circle stays one disc at a ${name}`, () => {
    for (const size of [0.45, 1.3, 5, 16])
      for (const x of [-0.05, -0.3, 0.2, -size * 0.5]) {
        const { up, drop, rise, slope } = disc(ground, x, 0.1, size);
        assert.ok(up > 0.8, `${name} ${size} m at ${x}: tips over, ${up.toFixed(2)}`);
        assert.ok(slope < 0.35, `${name} ${size} m at ${x}: folds, slope ${slope.toFixed(2)}`);
        assert.ok(
          Math.max(drop, rise) < size * 1.1,
          `${name} ${size} m at ${x}: hangs ${drop.toFixed(2)} or stands ${rise.toFixed(2)}`,
        );
      }
  });
test("the circle lies on a hill and on a gentle hollow", () => {
  for (const ground of [
    ((x, y) => 70 + x * 0.12 - y * 0.05) as Ground,
    ((x, y) => 70 + (x * x + y * y) * 0.01) as Ground,
  ]) {
    const { high, flat } = disc(ground, 3, -2, 4),
      gap = Math.max(...high.map((h, k) => Math.abs(h - ground(flat[k * 3], flat[k * 3 + 1], h))));
    assert.ok(gap < 0.12, `floats ${gap.toFixed(2)} m`);
  }
});
