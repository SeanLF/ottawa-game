import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Drop,
  dropped,
  glide,
  jumps,
  next,
  opened,
  opens,
  type Pull,
  packed,
  softly,
  spot,
  spread,
  warns,
} from "./parachute-rules.ts";

const STEP = 1 / 60,
  still: Pull = { ahead: 0, side: 0, look: 0 };
const run = (d: Drop, pull: Partial<Pull>, seconds: number, each: (d: Drop) => void = () => {}): Drop => {
  let now = d;
  for (let t = 0; t < seconds; t += STEP) {
    now = next(now, { ...still, look: now.face, ...pull }, STEP);
    each(now);
  }
  return now;
};
const gliding = (): Drop => run(opened(dropped(0, 0, -50, 0)), {}, 3);
test("he falls about 200 km/h flat, faster head down and slower with his chest up", () => {
  for (const [ahead, least, most] of [
    [0, 53, 56],
    [1, 72, 76],
    [-1, 43, 47],
  ]) {
    const { vz } = run(dropped(0, 0, 0, 0), { ahead }, 25);
    assert.ok(-vz > least && -vz < most, `${ahead} ${vz}`);
  }
});
test("the speed of the plane bleeds off, and he never gets faster along the ground by falling", () => {
  let last = 300;
  const end = run(dropped(300, 0, 0, 0), {}, 12, ({ vx }) => {
    assert.ok(vx <= last + 1e-9);
    last = vx;
  });
  assert.ok(end.vx < 12, String(end.vx));
});
test("the stick moves him a little while he falls", () => {
  const { vx, vy } = run(dropped(0, 0, -50, 1), { ahead: 1 }, 6);
  assert.ok(Math.hypot(vx, vy) > 6 && Math.abs(Math.atan2(vy, vx) - 1) < 0.05);
});
test("half a second after the key he hangs, and then he sinks 5 m/s and goes 9", () => {
  const hangs = run(opened(dropped(20, 5, -55, 0)), {}, opens.lasts + STEP);
  assert.equal(hangs.act, "glides");
  assert.ok(hangs.vz > -8.5, String(hangs.vz));
  assert.equal(spread(hangs), 1);
  const { vx, vy, vz } = gliding();
  assert.ok(Math.abs(vz + glide.sink) < 0.1 && Math.abs(Math.hypot(vx, vy) - glide.ahead) < 0.2);
});
test("a pull before the ground is soft for a moment, one held too long is not, and nothing makes him climb", () => {
  let soft = 0;
  const end = run(gliding(), { ahead: -1 }, 5, ({ vz }) => {
    assert.ok(vz < 0);
    if (softly(-vz)) soft += STEP;
  });
  assert.ok(soft > 0.6 && soft < 1.6, String(soft));
  assert.ok(-end.vz > glide.sink);
  assert.ok(!softly(-gliding().vz));
});
test("the stick turns the canopy to its own side, and it comes level again", () => {
  const right = run(gliding(), { side: 1 }, 2),
    left = run(gliding(), { side: -1 }, 2);
  assert.ok(right.face < -1.2 && left.face > 1.2 && right.bank > 0.4);
  assert.ok(Math.abs(run(right, {}, 3).bank) < 0.01);
});
test("the key is named in time to use it", () => {
  assert.ok(warns(dropped(0, 0, -55, 0), 270));
  assert.ok(!warns(dropped(0, 0, -55, 0), 400));
  assert.ok(warns(dropped(0, 0, -2, 0), 39));
  assert.ok(!warns(opened(dropped(0, 0, -55, 0)), 20));
});
test("a second press changes nothing", () => {
  const d = gliding();
  assert.equal(opened(d), d);
});
test("no chute on the broom, and in the 1890s only from the balloon", () => {
  assert.deepEqual(
    (["arms", "broom", "drone", "plane", "jet", "balloon"] as const).map((f) =>
      [packed(f, false), packed(f, true), jumps(f, false), jumps(f, true)].map(Number).join(""),
    ),
    ["1000", "0000", "1010", "1010", "1010", "1111"],
  );
});
test("a tower is no garage roof", () => {
  assert.deepEqual(
    [
      spot({ high: 60, ice: false, lawn: false }),
      spot({ high: 5, ice: false, lawn: true }),
      spot({ high: 0, ice: true, lawn: false }),
      spot({ high: 0, ice: false, lawn: true }),
      spot({ high: 0, ice: false, lawn: false }),
    ],
    ["tower", "roof", "canal ice", "hill lawn", "ground"],
  );
});
