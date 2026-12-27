import assert from "node:assert/strict";
import { test } from "node:test";
import { knees, sways } from "./eyes.ts";
import { type Acts, gait, pace } from "./gait.ts";
import { PULL } from "./leaps.ts";

const acts: Acts = {
  walk: [0, 26, 24, 1.402],
  run: [26, 23, 30, 3.075],
  stand: [49, 142, 8, 0],
  look: [191, 72, 8, 0],
  swift: [284, 24, 33.333, 5.283],
  sprint: [308, 24, 30, 6.232],
  left: [332, 25, 30, 0],
  right: [357, 25, 30, 0],
};
test("his eyes hold still while he stands, and move by centimetres while he goes", () => {
  const g = gait();
  assert.deepEqual(sways(g), { up: 0, left: 0 });
  let most = 0;
  for (let k = 0; k < 240; k += 1) {
    pace(g, acts, 12, false, 1 / 120);
    most = Math.max(most, Math.abs(sways(g).up));
  }
  assert.ok(most > 0.015 && most < 0.03, String(most));
});
test("his eyes never jump: starting, speeding up, slowing down and stopping", () => {
  const g = gait();
  let was = sways(g);
  for (let t = 0; t < 8; t += 1 / 120) {
    pace(
      g,
      acts,
      t < 1 ? 0 : t < 4 ? Math.min(12, (t - 1) * 7) : t < 6 ? Math.max(1.2, 12 - (t - 4) * 9) : 0,
      false,
      1 / 120,
    );
    const now = sways(g);
    assert.ok(Math.hypot(now.up - was.up, now.left - was.left) < 0.008, `${t}`);
    was = now;
  }
  assert.ok(Math.hypot(was.up, was.left) < 1e-9);
});
/** His eyes over the ground from the push until a second after he is down, 120 times a second. */
const leapt = (
  up: number,
  from: number,
  jumped: boolean,
  feet = true,
): { eyes: number[]; behind: number[]; lands: number } => {
  const step = knees(),
    eyes: number[] = [],
    behind: number[] = [],
    DT = 1 / 120;
  let v = up,
    h = from,
    lands = 0;
  for (let after = 0; after < 120; ) {
    if (h > 0 || !eyes.length) {
      h = Math.max(0, h + v * DT);
      v -= PULL * DT;
    }
    const now = step(DT, h > 0 ? { up: v, over: h, jumped } : null, feet);
    eyes.push(h + now.eyes);
    behind.push(h + now.behind);
    if (h <= 0) {
      if (!after) lands = eyes.length;
      after += 1;
    }
  }
  return { eyes, behind, lands };
};
test("he comes down into his knees: a little after a hop, more after a drop, and stands again within a second", () => {
  const low = (l: { eyes: number[] }): number => Math.min(...l.eyes),
    hop = low(leapt(5.8, 0, true)),
    drop = low(leapt(0, 5, false));
  assert.ok(hop < -0.05 && hop > -0.16, String(hop));
  assert.ok(drop < hop - 0.05 && drop > -0.4, String(drop));
  assert.ok(Math.abs(leapt(5.8, 0, true).eyes.at(-1) ?? 1) < 0.005);
});
test("when his feet stop, his eyes still go down", () => {
  const { eyes, lands } = leapt(5.8, 0, true),
    after = (eyes[lands + 1] - eyes[lands]) * 120;
  assert.ok(after < -1 && after > -4, String(after));
});
test("from behind he is seen to rise, and the camera never jumps", () => {
  const { behind } = leapt(5.8, 0, true),
    top = Math.max(...behind);
  assert.ok(top > 0.6 && top < 1.05, String(top));
  behind.slice(1).forEach((h, k) => assert.ok(Math.abs(h - behind[k]) < 0.06, String(k)));
});
test("who gets onto something in the air does not bend his knees", () => {
  for (const v of leapt(5.8, 0, true, false).eyes.slice(-60)) assert.ok(Math.abs(v) < 1e-6);
});
