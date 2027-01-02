import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { limbs, spring } from "./flight-limbs.ts";
import {
  CROUCH,
  FULL,
  type Going,
  kneels,
  LANDS,
  lands,
  later,
  leans,
  OFF,
  STANCES,
  type Stage,
  shares,
} from "./landing-stages.ts";

const still: Going = { ahead: 0, rise: 0, slows: 0, over: 40, falls: false, stage: null, clock: 0 },
  go = (more: Partial<Going>): Going => ({ ...still, ...more });
const most = (g: Going): string => Object.entries(shares(g)).sort((a, b) => b[1] - a[1])[0][0];
test("the stances always add up to one whole man", () => {
  for (const ahead of [-5, 0, 8, 16, 40, 80, 120])
    for (const rise of [-20, 0, 15])
      for (const slows of [0, 20, 200])
        for (const stage of [null, { act: "off", t: 0.4, hard: 1 }, { act: "lands", t: 0.5, hard: 0.6 }] as const) {
          const all = Object.values(shares(go({ ahead, rise, slows, stage, over: 3 })));
          assert.ok(all.every((k) => k >= 0) && Math.abs(all.reduce((a, b) => a + b, 0) - 1) < 1e-9);
        }
});
test("one fist ahead when he is fast, both at full speed, arms out when he brakes, a fist up when he shoots up", () => {
  assert.deepEqual(
    [
      most(still),
      most(go({ ahead: 7 })),
      most(go({ ahead: 40 })),
      most(go({ ahead: FULL + 5 })),
      most(go({ ahead: 40, slows: 60 })),
      most(go({ rise: 30 })),
    ],
    ["hovers", "drifts", "reaches", "spears", "brakes", "reaches"],
  );
});
test("no stance comes at a stroke: a little more speed changes little", () => {
  let old = shares(still);
  for (let ahead = 0; ahead < 120; ahead += 0.25) {
    const now = shares(go({ ahead }));
    for (const n of STANCES) assert.ok(Math.abs(now[n] - old[n]) < 0.06, `${n} at ${ahead}`);
    old = now;
  }
});
test("he lies flat along his way, stands up straight when he climbs, and leans back when he brakes", () => {
  assert.ok(Math.abs(leans(go({ ahead: 60 })) - Math.PI / 2) < 0.01);
  assert.ok(
    leans(go({ rise: 40 })) < 0.05 && leans(go({ ahead: 40, slows: 60 })) < -0.15 && Math.abs(leans(still)) < 1e-9,
  );
  assert.ok(leans(go({ ahead: 40, rise: -40 })) > 2);
});
test("the crouch waits for the push, the kneeling ends, and sooner when he wants to walk", () => {
  const lasts = (s: Stage, walks: boolean): number => {
    let t = 0,
      now: Stage | null = s;
    while (now && t < 5) {
      now = later(now, walks, 0.01);
      t += 0.01;
    }
    return t;
  };
  assert.equal(lasts({ act: "crouch", t: 0, hard: 1 }, false), lasts({ act: "crouch", t: 0, hard: 1 }, true));
  assert.ok(lasts({ act: "crouch", t: 0, hard: 1 }, false) > 4 && CROUCH < OFF);
  assert.ok(Math.abs(lasts(lands(12), false) - LANDS) < 0.03 && lasts(lands(12), true) < 0.65);
  assert.ok(kneels(lands(12)) && !kneels({ act: "lands", t: 0.5, hard: 1 }) && !kneels(null));
});
test("no bone gets shorter between two stances, and a nudge turns what hangs on it too", () => {
  const turned = (deg: number) =>
      new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (deg * Math.PI) / 180).toArray(),
    one = (deg: number) => ({ hips: [0, 1, 0], turns: [0, 0, 0, 1, ...turned(deg), 0, 0, 0, 1], fists: [0, 0] }),
    none = shares(still),
    { mix, place, nudge } = limbs({
      bones: ["hip", "knee", "foot"],
      parents: [-1, 0, 1],
      rest: [
        [0, 1, 0],
        [0, 0.6, 0],
        [0, 0.1, 0],
      ],
      stances: Object.fromEntries(STANCES.map((n) => [n, one(n === "reaches" ? 170 : 0)])) as never,
    });
  for (const k of [0, 0.3, 0.5, 0.8, 1]) {
    mix({ ...none, hovers: 1 - k, reaches: k });
    assert.ok(
      Math.abs(place[1].distanceTo(place[2]) - 0.5) < 1e-9 && Math.abs(place[0].distanceTo(place[1]) - 0.4) < 1e-9,
    );
  }
  mix(none);
  const before = place[2].clone();
  nudge("knee").set(0.5, 0, 0);
  mix(none);
  assert.ok(place[2].distanceTo(before) > 0.2 && Math.abs(place[1].y - 0.6) < 1e-9);
});
test("a spring comes late, swings past and comes to rest, at any frame rate", () => {
  for (const fps of [30, 60, 120]) {
    const s = spring(9, 0.4),
      to = new Vector3(1, 0, 0);
    let top = 0;
    for (let t = 0; t < 4; t += 1 / fps) {
      s.step(to, 1 / fps);
      if (t < 0.05) assert.ok(s.at.x < 0.3);
      top = Math.max(top, s.at.x);
    }
    assert.ok(top > 1.1 && top < 1.5 && Math.abs(s.at.x - 1) < 0.01, `${fps}: ${top}`);
  }
});
