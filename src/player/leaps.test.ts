import assert from "node:assert/strict";
import { test } from "node:test";
import { type Air, type Leap, joined, next, pictures, PUSH, share, sinks } from "./leaps.ts";

const DT = 1 / 120;
/** Every moment from the push, or from the edge, until he walks again. */
const seen = ({
  up,
  over,
  jumped,
  speed,
  pull = 14,
}: {
  up: number;
  over: number;
  jumped: boolean;
  speed: number;
  pull?: number;
}): Leap[] => {
  const all: Leap[] = [];
  let l: Leap | null = null,
    v = up,
    h = over;
  for (let k = 0; k < 1200; k += 1) {
    if (h > 0 || k === 0) {
      h = Math.max(0, h + v * DT);
      v -= pull * DT;
    }
    const air: Air | null = h > 0 ? { up: v, over: h, jumped } : null;
    l = next(l, air, speed, DT);
    if (!l) return all;
    all.push(l);
  }
  throw new Error("he never came down");
};
const much = (l: Leap, take: string): number =>
  pictures(l)
    .filter(([t]) => t === take)
    .reduce((sum, [, , s]) => sum + s, 0);
const CASES = [
  { up: 5.8, over: 0, jumped: true, speed: 0 },
  { up: 5.8, over: 0, jumped: true, speed: 5 },
  { up: 7.5, over: 0, jumped: true, speed: 2 },
  { up: 0, over: 1.3, jumped: false, speed: 1.4 },
  { up: 0, over: 9, jumped: false, speed: 3, pull: 9.81 },
];
test("in the air the shares are the whole of him, and no picture jumps to another", () => {
  for (const c of CASES)
    for (const l of seen(c)) {
      const sum = pictures(l).reduce((a, [, , s]) => a + s, 0);
      assert.ok(l.down ? sum <= 1 : Math.abs(sum - 1) < 1e-9, `${sum} at ${l.t}`);
    }
});
test("between two pictures of the screen no share changes by more than a third, except where the pose before is carried over", () => {
  for (const c of CASES) {
    const all = seen(c);
    all.slice(1).forEach((l, k) => {
      if (l.down !== all[k].down || joined(l) < 1) return;
      for (const take of ["hop", "stride", "fall", "land"])
        assert.ok(Math.abs(much(l, take) - much(all[k], take)) < 0.34, `${take} at ${l.t}`);
    });
  }
});
test("he is off the ground at once, and his feet leave it within the push", () => {
  const [first, ...rest] = seen(CASES[0]);
  assert.ok(first.over > 0 && !first.down);
  assert.ok(sinks(first) > 0);
  assert.ok(rest.filter((l) => l.t >= PUSH).every((l) => sinks(l) === 0));
});
test("his legs reach for the ground just before it, from any height", () => {
  for (const c of CASES) {
    const last = seen(c)
      .filter((l) => !l.down)
      .at(-1) as Leap;
    assert.ok(much(last, "land") > 0.9, `${much(last, "land")} from ${c.over}`);
  }
});
test("he strides when he runs and tucks his knees when he stands", () => {
  const top = (c: (typeof CASES)[number]) =>
    seen(c)
      .filter((l) => !l.down)
      .reduce((a, l) => (Math.abs(l.up) < Math.abs(a.up) ? l : a));
  assert.ok(much(top(CASES[0]), "hop") > 0.95);
  assert.ok(much(top(CASES[1]), "stride") > 0.95);
});
test("a high fall is a long one with a hard and longer landing", () => {
  const low = seen(CASES[0]),
    high = seen(CASES[4]),
    down = (all: Leap[]) => all.filter((l) => l.down),
    most = (all: Leap[]) => Math.max(...down(all).map((l) => much(l, "land")));
  assert.equal(Math.max(...low.map((l) => much(l, "fall"))), 0);
  assert.ok(Math.max(...high.map((l) => much(l, "fall"))) > 0.5);
  assert.ok(most(high) > most(low) && down(high).length > down(low).length);
});
test("after a landing he walks again, and faster when he is on his way", () => {
  const stands = seen(CASES[0]).filter((l) => l.down),
    goes = seen(CASES[1]).filter((l) => l.down);
  assert.ok(goes.length < stands.length && share(stands.at(-1) as Leap) < 0.05);
});
