import assert from "node:assert/strict";
import { test } from "node:test";
import { fired, footing, holstered, next, pulled, ready, type Stance, type Wish } from "./aiming-state.ts";

const go = (
  s: Stance,
  w: Partial<Wish>,
  from: number,
  seconds: number,
  seen: (s: Stance, t: number) => void = () => {},
): Stance => {
  let now = s;
  for (let k = 1; k <= Math.round(seconds * 60); k += 1) {
    const t = from + k / 60;
    now = next(now, { on: true, aims: false, loads: 0, speed: 0, ...w }, t, 1 / 60);
    seen(now, t);
  }
  return now;
};
test("he draws the gun and carries it low, and raises it only to aim", () => {
  const low = go(holstered(), {}, 0, 1);
  assert.equal(low.out, 1);
  assert.equal(low.aim, 0);
  assert.ok(ready(go(low, { aims: true }, 1, 0.2)));
  assert.equal(go(low, { on: false }, 1, 0.6).out, 0);
});
test("the first shot out of the low carry waits less than a tenth of a second", () => {
  const low = go(holstered(), {}, 0, 1);
  assert.ok(ready(go(pulled(low, 1), {}, 1, 0.09)));
});
test("nothing jumps from one picture to the next", () => {
  let was = holstered();
  const calm = (s: Stance): void => {
    for (const k of ["out", "aim", "load", "stand"] as const) assert.ok(Math.abs(s[k] - was[k]) < 0.17, k);
    was = s;
  };
  let s = go(was, {}, 0, 1, calm);
  s = go(s, { aims: true, speed: 1.4 }, 1, 0.3, calm);
  s = go(s, { loads: 0.5 }, 1.3, 0.3, calm);
  go(s, { on: false }, 1.6, 1, calm);
});
test("fast fire adds up to less than two single shots", () => {
  let s = holstered();
  for (let k = 0; k < 20; k += 1) s = fired(s, 1, k * 0.08);
  const left = s.shots.filter((q) => 1.52 - q.at < 0.8).reduce((a, q) => a + q.much * (1 - (1.52 - q.at) / 0.8), 0);
  assert.ok(left < 2, left.toFixed(2));
});
test("his feet go his way, and backwards when he steps away from what he aims at", () => {
  const deg = Math.PI / 180,
    at = (way: number, was = false) => footing({ look: 0, way: way * deg, speed: 1.4 }, true, was);
  assert.ok(Math.abs(at(60).to - 60 * deg) < 1e-9 && !at(60).back);
  assert.ok(at(180).back && Math.abs(at(180).to) < 1e-9);
  assert.ok(at(135).back && Math.abs(at(135).to + 45 * deg) < 1e-9);
  assert.ok(at(90, true).back && !at(90).back);
  assert.deepEqual(footing({ look: 1, way: 2, speed: 0 }, true, false), { to: 1, back: false });
  assert.deepEqual(footing({ look: 1, way: 2, speed: 3 }, false, false), { to: 2, back: false });
});
