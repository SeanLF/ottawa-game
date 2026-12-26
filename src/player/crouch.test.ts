import assert from "node:assert/strict";
import { test } from "node:test";
import { crouch, crouched, dip, type Crouch, type Facts, loudness, next, settles, slid, tapped, UPRIGHT } from "./crouch.ts";

const free: Facts = { may: true, roomy: true, runs: false }, STILL = { vx: 0, vy: 0 }, RUN = { vx: 0, vy: 9 };
const after = (c: Crouch, facts: Facts, seconds: number): Crouch => { for (let t = 0; t < seconds - 1e-9; t += 1 / 60) c = next(c, facts, 1 / 60); return c; };
const down = after(tapped(UPRIGHT, free, STILL), free, 1);

test("a tap puts him down and the next one gets him up", () => {
  assert.equal(down.down, true);
  assert.equal(down.much, 1);
  const up = after(tapped(down, free, STILL), free, 1);
  assert.equal(up.down, false);
  assert.equal(up.much, 0);
});
test("in the air, on a ride or on a seat the button does nothing", () => {
  assert.equal(tapped(UPRIGHT, { ...free, may: false }, STILL), UPRIGHT);
});
test("out of a run he slides the way he ran, then stays down though he still holds the run button", () => {
  const runs = { ...free, runs: true }, first = tapped(UPRIGHT, runs, RUN);
  assert.ok(first.slide);
  assert.ok(Math.abs(first.slide.way - Math.PI / 2) < 1e-9);
  assert.ok(after(first, runs, crouch.slide.lasts - 0.05).slide);
  const ended = after(first, runs, crouch.slide.lasts + 0.05);
  assert.equal(ended.slide, null);
  assert.equal(ended.down, true);
});
test("a walk is too slow for a slide", () => { assert.equal(tapped(UPRIGHT, free, { vx: 5, vy: 0 }).slide, null); });
test("a slide is braked from his speed to its end and never faster than he may", () => {
  const { slide } = tapped(UPRIGHT, free, { vx: 30, vy: 0 });
  assert.ok(slide);
  const speeds = [0, 0.2, 0.4, 0.6, 0.7].map((t) => slid({ ...slide, t }));
  assert.equal(speeds[0], crouch.slide.most);
  assert.ok(speeds.every((v, k) => !k || v < speeds[k - 1]));
  assert.ok(Math.abs(speeds[4] - crouch.slide.ends) < 1e-6);
});
test("a new press of the run button gets him up, one that he still holds does not", () => {
  const held = after(tapped(UPRIGHT, { ...free, runs: true }, STILL), { ...free, runs: true }, 0.5);
  assert.equal(held.down, true);
  assert.equal(next(next(held, free, 0.02), { ...free, runs: true }, 0.02).down, false);
});
test("a jump, a ride or a seat gets him up", () => { assert.equal(next(down, { ...free, may: false }, 0.02).down, false); });
test("under a low ceiling neither the button nor running gets him up", () => {
  const low = { ...free, roomy: false };
  assert.equal(tapped(down, low, STILL).down, true);
  assert.equal(next(next(down, low, 0.02), { ...low, runs: true }, 0.02).down, true);
});
test("his eyes come down to a metre, and lower still in a slide", () => {
  assert.equal(dip(UPRIGHT, 0, 1.7), 0);
  assert.ok(Math.abs(1.7 - dip(down, 0, 1.7) - crouch.eyes) < 1e-9);
  assert.ok(dip(down, 1, 1.7) > dip(down, 0, 1.7));
});
test("down he is quieter than on his feet at the same speed, and a slide is heard", () => {
  assert.ok(loudness(down, crouch.pace) < loudness(UPRIGHT, crouch.pace) / 2);
  assert.equal(loudness(UPRIGHT, 0), 0);
  assert.equal(loudness(UPRIGHT, 20), 1);
  assert.ok(loudness({ much: 1, slide: { t: 0, way: 0, from: 9 } }, 9) > loudness(down, crouch.pace));
});
test("others read whether he is down and how loud he is", () => {
  settles(down, crouch.pace, 1);
  const { down: is, loud, seen, high } = crouched();
  assert.deepEqual([is, seen, high], [true, crouch.seen, crouch.body]);
  assert.ok(loud > 0 && loud < 0.1);
  settles(UPRIGHT, 0, 1);
  assert.deepEqual([crouched().down, crouched().seen, crouched().hand, crouched().high], [false, 1, 1, 1]);
});
