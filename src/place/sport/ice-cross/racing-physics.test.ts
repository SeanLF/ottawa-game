import assert from "node:assert/strict";
import { test } from "node:test";
import { track } from "./course-geometry.ts";
import rules from "./racing-physics.json" with { type: "json" };
import { type Asks, type Racer, racer, skates } from "./racing-physics.ts";

const GO: Asks = { go: 1, brake: 0, side: 0, low: false, hop: false },
  { plan } = track,
  middle = (r: Racer): number => Math.max(-1, Math.min(1, r.d * 0.8));
const run = (
  asks: (r: Racer, t: number) => Partial<Asks>,
  { from = racer(plan.gate, 0), to = plan.finish, dt = 1 / 120, each = (_: Racer): void => {} } = {},
) => {
  let r = from,
    t = 0,
    falls = 0;
  while (r.s < to && t < 120) {
    const { now, felt } = skates(track, r, { ...GO, ...asks(r, t) }, dt);
    falls += Number(felt === "falls");
    r = now;
    t += dt;
    each(r);
  }
  return { r, t, falls };
};

test("whoever pushes and steers comes down in half a minute, on his feet", () => {
  const { t, falls, r } = run((q) => ({ side: middle(q) }));
  assert.ok(t > 26 && t < 40, `${t}`);
  assert.equal(falls, 0);
  assert.ok(r.v > 10);
});
test("a picture rate of 40 gives nearly the same time as one of 120", () => {
  const [a, b] = [1 / 120, 1 / 40].map((dt) => run((q) => ({ side: middle(q) }), { dt }).t);
  assert.ok(Math.abs(a - b) < 1.5, `${a} ${b}`);
});
test("low on the straight is faster than upright", () => {
  const [low, up] = [true, false].map(
    (is) => run((q) => ({ low: is, side: middle(q) }), { from: racer(165, 0, 13), to: 330 }).t,
  );
  assert.ok(low < up - 0.3, `${low} ${up}`);
});
test("whatever he does he stays between the boards and stops before the end", () => {
  for (let seed = 1; seed < 40; seed += 1) {
    const dice = (t: number, k: number): number => Math.sin(Math.floor(t * 2) * 12.9 * k + seed * 78.2),
      wild = (_: Racer, t: number): Partial<Asks> => ({
        go: dice(t, 1) > -0.4 ? 1 : 0,
        side: dice(t, 2),
        low: dice(t, 3) > 0,
        hop: dice(t, 4) > 0.8,
      });
    const { r } = run(wild, {
      each: (q) => {
        assert.ok(
          Math.abs(q.d) <= track.at(q.s).half && q.v < 26 && q.high >= 0 && Number.isFinite(q.up),
          JSON.stringify(q),
        );
      },
    });
    assert.ok(r.s >= plan.finish, `seed ${seed} stays at ${r.s}`);
    const end = run(() => ({ go: 0 }), { from: r, to: track.long - 1 }).r;
    assert.ok(end.s < track.long - 1.5 && end.v < 0.1, `seed ${seed} ends at ${end.s}`);
  }
});
test("too fast into the bend without a hand on the edge he hits the boards, and a hard blow lays him down for a while", () => {
  const { falls } = run(() => ({ low: true }), { from: racer(112, 0, 19), to: 160 });
  assert.equal(falls, 1);
  let r: Racer = { ...racer(170, 0, 10), lies: rules.lies },
    t = 0;
  while (r.lies > 0) {
    ({ now: r } = skates(track, r, GO, 1 / 60));
    t += 1 / 60;
  }
  assert.ok(Math.abs(t - rules.lies) < 0.05 && r.v < 10);
});
test("a hop takes him off the ice and down again, and the big drops carry him without one", () => {
  let top = 0;
  run((q) => ({ hop: q.s > 21 && q.s < 21.5 }), {
    from: racer(20, 0, 7),
    to: 27,
    each: (q) => {
      top = Math.max(top, q.high);
    },
  });
  assert.ok(top > 0.35 && top < 0.8, `${top}`);
  top = 0;
  run(() => ({}), {
    from: racer(150, 0, 15),
    to: 200,
    each: (q) => {
      top = Math.max(top, q.high);
    },
  });
  assert.ok(top > 0.2, `${top}`);
});
test("on the flat he rolls on for a long way, and the brake stops him soon", () => {
  const free = run(() => ({ go: 0 }), { from: racer(18, 0, 7), to: 29 }).r.v,
    held = run(() => ({ go: 0, brake: 1 }), { from: racer(18, 0, 7), to: 29 }).r;
  assert.ok(free > 5.5, `${free}`);
  assert.ok(held.v < 0.1 && held.s < 24, `${held.v} ${held.s}`);
});
