import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CALM,
  comes,
  type Gait,
  gait,
  HASTE,
  leaving,
  left,
  type Nearing,
  share,
  takes,
} from "./approach-prediction.ts";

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

const AWAY: [x: number, y: number][] = [
    [0, 0],
    [-2, 9],
    [-12, 20],
    [-28, 9],
    [-48, -3],
    [-96, -33],
    [-176, -83],
  ],
  DOORS: Record<string, [x: number, y: number]> = { mall: [0, 0], senate: [-131, -26], chateau: [-165, -40] };
const passes = (speed: number): { most: number; begun: string[] } => {
  let x = 0,
    y = 0;
  const halls = Object.entries(DOORS).map(([id, door]) => ({
      id,
      step: gait(),
      gone: leaving(12),
      near: { far: () => Math.hypot(door[0] - x, door[1] - y), comes: false, stands: id === "mall" },
    })),
    begun: string[] = [];
  let most = 0;
  for (const [k, to] of AWAY.slice(1).entries()) {
    const from = AWAY[k],
      long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let at = 0; at < long; at += speed * FRAME) {
      x = from[0] + ((to[0] - from[0]) * at) / long;
      y = from[1] + ((to[1] - from[1]) * at) / long;
      for (const { id, step, gone, near } of halls) {
        const g = step(FRAME, x, y, 0, near.far());
        near.comes = comes(g, 12);
        if (gone(FRAME, g)) near.stands = false;
        if (near.stands || !near.comes) continue;
        if (!takes(near, new Set(halls.map((one) => one.near)), 12)) continue;
        near.stands = true;
        begun.push(id);
      }
      most = Math.max(most, halls.filter((one) => one.near.stands).length);
    }
  }
  return { most, begun };
};
test("on a phone the halls he runs to after the mall come one by one, the nearest first", () => {
  const { most, begun } = passes(8);
  assert.equal(begun[0], "senate");
  assert.equal(most, 1);
  const mall: Nearing = { far: () => 45, comes: false, stands: true },
    senate: Nearing = { far: () => 80, comes: true, stands: false },
    chateau: Nearing = { far: () => 92, comes: true, stands: false };
  assert.equal(takes(senate, [mall, senate, chateau], 12), false);
  mall.stands = false;
  assert.equal(takes(senate, [mall, senate, chateau], 12), true);
  assert.equal(takes(chateau, [mall, senate, chateau], 12), false);
  senate.stands = true;
  assert.equal(takes({ ...chateau, far: () => 40 }, [mall, senate], 12), false);
  assert.equal(takes({ ...chateau, far: () => 11 }, [mall, senate], 12), true);
  Object.assign(senate, { comes: false, stands: false });
  assert.equal(takes(chateau, [mall, senate, chateau], 12), true);
});
