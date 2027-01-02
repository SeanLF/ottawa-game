import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Crouch,
  crouch,
  crouched,
  dip,
  type Facts,
  loudness,
  lying,
  next,
  rises,
  screened,
  settles,
  slid,
  slopes,
  tapped,
  UPRIGHT,
} from "./crouch.ts";

const free: Facts = { may: true, room: 3, lies: true, runs: false, holds: false },
  STILL = { vx: 0, vy: 0 },
  RUN = { vx: 0, vy: 9 };
const after = (c: Crouch, facts: Facts, seconds: number): Crouch => {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) c = next(c, facts, 1 / 60);
  return c;
};
const down = after(tapped(UPRIGHT, free, STILL), free, 1),
  holds = { ...free, holds: true },
  flat = after(tapped(UPRIGHT, free, STILL), holds, 2);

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
  const runs = { ...free, runs: true },
    first = tapped(UPRIGHT, runs, RUN);
  assert.ok(first.slide);
  assert.ok(Math.abs(first.slide.way - Math.PI / 2) < 1e-9);
  assert.ok(after(first, runs, crouch.slide.lasts - 0.05).slide);
  const ended = after(first, runs, crouch.slide.lasts + 0.05);
  assert.equal(ended.slide, null);
  assert.equal(ended.down, true);
});
test("a walk is too slow for a slide", () => {
  assert.equal(tapped(UPRIGHT, free, { vx: 5, vy: 0 }).slide, null);
});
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
test("a jump, a ride or a seat gets him up", () => {
  assert.equal(next(down, { ...free, may: false }, 0.02).down, false);
});
test("under a low ceiling neither the button nor running gets him up", () => {
  const low = { ...free, room: 1.5 };
  assert.equal(next(tapped(down, low, STILL), low, 0.02).down, true);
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
  assert.ok(loudness({ much: 1, lies: 0, slide: { t: 0, way: 0, from: 9 } }, 9) > loudness(down, crouch.pace));
});
test("others read whether he is down and how loud he is", () => {
  settles(down, crouch.pace, 1);
  const { down: is, loud, seen, high } = crouched();
  assert.deepEqual([is, seen, high], [true, crouch.seen, crouch.body]);
  assert.ok(loud > 0 && loud < 0.1);
  settles(UPRIGHT, 0, 1);
  assert.deepEqual([crouched().down, crouched().seen, crouched().hand, crouched().high], [false, 1, 1, 1]);
});
test("held, the button takes him on to his belly, from his feet and from a crouch, and a short tap does not", () => {
  assert.deepEqual([down.flat, down.lies], [false, 0]);
  assert.deepEqual([flat.flat, flat.lies], [true, 1]);
  const early = after(tapped(down, free, STILL), holds, crouch.flat.after - 0.05);
  assert.deepEqual([early.down, early.flat], [true, false]);
  assert.equal(after(early, holds, 0.1).flat, true);
});
test("from his belly a tap brings him up to a crouch, however long he holds it", () => {
  const up = after(tapped(flat, free, STILL), holds, 1);
  assert.deepEqual([up.down, up.flat, up.lies], [true, false, 0]);
});
test("running or a jump gets him up from his belly, and only as far as there is room", () => {
  assert.equal(next(next(flat, free, 0.02), { ...free, runs: true }, 0.02).down, false);
  assert.deepEqual(
    [3, 1.5, 1].map((room) => rises(flat, { room })).map((c) => [c.down, c.flat]),
    [
      [false, false],
      [true, false],
      [true, true],
    ],
  );
  assert.equal(tapped(flat, { ...free, room: 1 }, STILL).flat, true);
});
test("held in a run he slides first and lies down after it", () => {
  const first = tapped(UPRIGHT, free, RUN),
    slides = after(first, holds, crouch.slide.lasts - 0.05);
  assert.deepEqual([slides.slide !== null, slides.flat], [true, false]);
  assert.equal(after(slides, holds, 0.2).flat, true);
});
test("on steep stairs he only crouches, on a ramp and beside a kerb he lies", () => {
  const steep = { ...holds, lies: false };
  assert.deepEqual(
    [after(tapped(UPRIGHT, steep, STILL), steep, 1).flat, next(flat, steep, 0.02).flat, next(flat, steep, 0.02).down],
    [false, false, true],
  );
  const rise = (much: number) => slopes((x) => x * much, 0, 0, 0);
  assert.ok(
    Math.abs(rise(0.7).ahead - 0.7) < 1e-9 && Math.abs(slopes((x) => x * 0.7, 0, 0, Math.PI / 2).aside + 0.7) < 1e-9,
  );
  assert.deepEqual([rise(0.7), rise(0.1), slopes((x) => (x > 0.1 ? 0.15 : 0), 0, 0, Math.PI / 2)].map(lying), [
    false,
    true,
    true,
  ]);
});
test("on his belly he is lower, quieter and harder to notice and to hit than in a crouch", () => {
  assert.ok(Math.abs(1.7 - dip(flat, 0, 1.7) - crouch.flat.eyes) < 1e-9);
  assert.ok(loudness(flat, crouch.flat.pace) < loudness(down, crouch.pace));
  settles(down, 0, 1);
  const low = { ...crouched() };
  settles(flat, 0, 1);
  for (const what of ["seen", "hand", "high", "hit"] as const)
    assert.ok(crouched()[what] < low[what] && low[what] < 1, what);
  assert.equal(crouched().flat, true);
  settles(UPRIGHT, 0, 1);
});
test("his eyes never jump on the way down or up", () => {
  let c = tapped(UPRIGHT, free, STILL),
    was = dip(c, 0, 1.7),
    most = 0;
  for (let k = 0; k < 240; k += 1) {
    if (k === 120) c = rises(c, free);
    c = next(c, k < 60 ? holds : free, 1 / 60);
    const now = dip(c, 0, 1.7);
    most = Math.max(most, Math.abs(now - was));
    was = now;
  }
  assert.ok(most < 0.1, most.toFixed(3));
  assert.equal(was, 0);
});
test("a bush hides him only while he is down in it", () => {
  settles(down, 0, 1);
  const open = crouched().seen;
  screened(true);
  settles(UPRIGHT, 0, 1);
  assert.equal(crouched().seen, 1);
  settles(down, 0, 1);
  assert.ok(crouched().seen < open * 0.25 && crouched().leafy);
  screened(false);
  settles(down, 0, 1);
  assert.equal(crouched().seen, open);
});
