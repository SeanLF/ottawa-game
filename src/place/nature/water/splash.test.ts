import assert from "node:assert/strict";
import { test } from "node:test";
import { ringAt, ringsOf, riseOf, wakeOf } from "./splash.ts";
import { deepAt, swims } from "./swimming.ts";

const falls = (speed: number, size: number) => ({ x: 0, y: 0, z: 5, speed, size });
test("a splash is larger the faster and the larger what falls in is, and slipping in makes none", () => {
  const [bin] = ringsOf(falls(4, 0.6), 10),
    [car] = ringsOf(falls(6, 2.2), 10);
  assert.ok(car.lasts > bin.lasts && car.strong > bin.strong && riseOf(falls(6, 2.2)) > riseOf(falls(4, 0.6)));
  assert.equal(ringsOf(falls(0.3, 0.6), 10).length, 0);
});
test("a ring spreads and fades, and is not seen before it begins", () => {
  const [, second] = ringsOf(falls(6, 1), 10),
    early = ringAt(second, second.from + 0.2)!,
    late = ringAt(second, second.from + 1.4)!;
  assert.equal(ringAt(second, 10), null);
  assert.ok(late.wide > early.wide && late.seen < early.seen);
  assert.equal(ringAt(second, second.from + second.lasts + 0.01), null);
});
test("a boat that hardly moves leaves no wake, and a fast one the longest", () => {
  assert.equal(wakeOf(0.1, 5), null);
  assert.ok(wakeOf(6, 5)!.long > wakeOf(1.5, 5)!.long);
});
test("whoever is in the water swims to the nearest bank whatever he was told, rises out of it there and is let go on dry ground", () => {
  let t = 0;
  const p = { x: 6, y: 0, z: 0, face: 0, size: 1 },
    walks = { ...p },
    all = swims<typeof p>({
      level: (x) => (x > 0 && x < 40 ? 3 : null),
      dry: (x) => x <= 0 || x >= 40,
      bank: () => 4.2,
      tall: () => 1.75,
      now: () => t,
    }),
    lies = { act: "struck", lies: true };
  assert.equal(all.order(walks, lies), lies, "who only wades or stands on a dock is left alone");
  all.soaks(p);
  let deep = 0,
    n = 0,
    was = -Infinity,
    up = -Infinity;
  for (; n < 1200 && all.in(p); n += 1) {
    t += 1 / 60;
    const o = all.order(p, lies)!;
    if (all.in(p)) {
      assert.ok(!o.lies && p.z === 3);
      assert.ok(was === -Infinity || Math.abs(o.high! - was) < 0.06, `jumps ${o.high! - was}`);
      was = up = o.high!;
      deep = Math.min(deep, o.high!);
    }
  }
  assert.ok(p.x <= 0 && p.x > -1 && n > 240 && n < 700, `${p.x} ${n}`);

  assert.ok(deep < -1.3 && deepAt(1.75, 0.2) > -0.3);
  assert.equal(all.order(p, lies), lies);
  assert.ok(p.z === 4.2 && Math.abs(up - 1.2) < 0.06, `he comes out at the height of the bank: ${p.z} ${up}`);
});
