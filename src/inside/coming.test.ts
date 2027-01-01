import assert from "node:assert/strict";
import { test } from "node:test";
import { CALM, comes, type Gait, gait, HASTE, leaving, left, share } from "./coming.ts";

const FRAME = 1 / 60,
  stands = (far: number, more: Partial<Gait> = {}): Gait => ({ far, nears: 0, speed: 0, lift: 0, ...more });
const goes = (speed: number, from: number, work: number): { left: number; most: number } => {
  const step = gait();
  let left = work,
    most = 0,
    begun = false;
  for (let far = from; far > 4; far -= speed * FRAME) {
    const g = step(FRAME, far, 0, 0, far);
    begun ||= comes(g);
    if (!begun || left <= 0) continue;
    const { ms } = share(g, left);
    most = Math.max(most, ms);
    left -= ms;
  }
  return { left, most };
};

test("nothing is built for somebody who flies by, races by or stands far away", () => {
  assert.equal(comes(stands(120)), false);
  assert.equal(comes(stands(10, { speed: 60, nears: 60 })), false);
  assert.equal(comes(stands(10, { lift: 30 })), false);
  assert.equal(comes(stands(100, { speed: 5, nears: -5 })), false);
  assert.equal(comes(stands(20)), true);
  assert.equal(comes(stands(20), 12), false);
  assert.equal(comes(stands(10), 12), true);
  assert.equal(comes(stands(20, { speed: 1.7, nears: 1.7 }), 12), true);
});

test("whoever goes straight to the door finds it ready with the first frame there, and no frame before gives more than a little", () => {
  for (const speed of [1.7, 5, 12]) {
    const { left, most } = goes(speed, 200, 720);
    assert.ok(left <= share(stands(3), left).ms, `${speed} m/s: ${left} ms left`);
    assert.ok(most <= HASTE);
  }
});

test("before the shut door he waits no longer than he must, and far from it building takes hardly anything", () => {
  assert.ok(share(stands(2), 700).ms > HASTE);
  assert.deepEqual(share(stands(70), 700), { ms: CALM, hurry: false });
  assert.ok(CALM <= 1);
});

test("nothing begins while he flies low and fast past a door", () => {
  const step = gait();
  let begun = false;
  for (let x = -300; x < 300; x += 1) begun ||= comes(step(FRAME, x, 0, 1, Math.hypot(x, 15)));
  assert.equal(begun, false);
});

const walks = (speed: number, from: number, secs: number, around?: number) => {
  const step = gait(),
    gone = leaving(around);
  for (let t = 0; t < secs; t += FRAME) {
    const far = from + speed * t;
    if (gone(FRAME, step(FRAME, far, 0, 0, far))) return { t, far };
  }
  return null;
};
test("a mall he walks or runs away from is let go within seconds, and it does not begin again there", () => {
  for (const speed of [1.7, 5.5, 12]) {
    const at = walks(speed, 1, 60, 12);
    assert.ok(at && at.far >= 30 && at.far < 90, `${speed} m/s: ${at?.far} m`);
    assert.equal(comes(stands(at.far, { speed, nears: -speed }), 12), false);
  }
  const far = walks(5.5, 1, 60)?.far ?? 0;
  assert.equal(comes(stands(far)), false);
});
test("it stays while he is near the door or comes back to it", () => {
  assert.equal(walks(0, 20, 60, 12), null);
  assert.equal(walks(-1.7, 100, 50, 12), null);
});
test("a hall is let go far away, and never while it is asked for", () => {
  assert.equal(left(120, false), false);
  assert.equal(left(250, false), true);
  assert.equal(left(250, true), false);
});
