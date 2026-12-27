import assert from "node:assert/strict";
import { test } from "node:test";
import { aloft, crafts, type Helm, type Run } from "./run.ts";
import { type Act, aerobatic, type Asks, type Clear, fits, over, stunts, tapped, type Taps } from "./stunts.ts";

const DT = 1 / 60,
  helm: Helm = { ahead: 1, side: 0, hurry: false, up: 0, tilt: 0, look: 0 },
  idle: Asks = { pull: 0, roll: 0, brake: false },
  ground: Clear = (_, lift) => lift > stunts.loop.clear,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const up = (lift: number, v = 200, pitch = 0): Run => ({ ...aloft(0, lift, "fighter"), v, pitch });
interface Seen {
  t: number;
  run: Run;
  ahead: number;
  began: Act | null;
}
/** Flies on; `asks` says from the time and the plane what he does. His look goes with the plane. */
const goes = (
  from: Run,
  seconds: number,
  asks: (t: number, r: Run) => Partial<Asks>,
  more: Partial<Helm> = {},
  clear: Clear = ground,
  may = true,
): Seen[] => {
  const all: Seen[] = [];
  let run = from,
    ahead = 0,
    tilt = 0;
  for (let t = 0; t < seconds; t += DT) {
    const n = aerobatic(run, { ...helm, look: run.face, tilt, ...more }, { ...idle, ...asks(t, run) }, DT, clear, may);
    run = n.run;
    ahead += run.v * Math.cos(run.pitch) * Math.cos(run.face) * DT;
    if (over(run)) tilt = Math.max(-0.3, Math.min(0.3, wrap(run.pitch)));
    all.push({ t, run, ahead, began: n.began });
  }
  return all;
};
const least = (all: Seen[]): number => Math.min(...all.map((s) => s.run.lift)),
  most = (all: Seen[]): number => Math.max(...all.map((s) => s.run.lift)),
  last = (all: Seen[]): Seen => all[all.length - 1];
/** Where its nose points and where its top points, up from the ground. */
const lies = ({ face, pitch, aero }: Run): number[] => {
  const p = pitch + (aero?.nose ?? 0),
    r = aero?.roll ?? 0;
  return [Math.cos(face) * Math.cos(p), Math.sin(face) * Math.cos(p), Math.sin(p), Math.cos(p) * Math.cos(r)];
};

test("held back it goes over the top and round, and comes out where it went in", () => {
  const all = goes(up(500), 8, (t, r) => ({ pull: t < 1 || (over(r) && r.pitch < 5) ? 1 : 0 })),
    begins = all.findIndex((s) => s.began === "loop"),
    { run } = last(all);
  assert.ok(begins >= 0 && begins < 30, `${begins}`);
  assert.equal(all.filter((s) => s.began).length, 1);
  assert.ok(
    all.some((s) => Math.cos(s.run.pitch) < -0.98),
    "never on its back",
  );
  assert.ok(most(all) - 500 > 200 && most(all) - 500 < 520, `${most(all)}`);
  assert.ok(
    Math.abs(run.lift - 500) < 140 && Math.abs(wrap(run.face)) < 0.1 && Math.abs(run.pitch) < 0.1,
    `${run.lift} ${run.face} ${run.pitch}`,
  );
});
test("nothing jumps: nose and top turn only so far in one moment, in all of it", () => {
  const all = [
    goes(up(500), 12, (t) => ({ pull: t < 11 ? 1 : 0 })),
    ...[1, 1.6, 2.2, 2.8, 3.4, 4, 5].map((ends) => goes(up(700), 9, (t) => ({ pull: t < ends ? 1 : 0 }))),
    goes(up(500), 8, (t) => ({ brake: t === 0, roll: t > 4 && t < 4.02 ? 1 : 0 })),
  ];
  for (const one of all)
    for (let k = 1; k < one.length; k += 1) {
      const a = lies(one[k - 1].run),
        b = lies(one[k].run);
      assert.ok(
        a.every((v, q) => Math.abs(v - b[q]) < 0.17),
        `at ${one[k].t.toFixed(2)} s: ${a.map((v) => v.toFixed(2))} to ${b.map((v) => v.toFixed(2))}`,
      );
    }
});
test("let go on its back it rolls upright and flies the other way", () => {
  const all = goes(up(500), 8, (_, r) => ({
      pull: r.pitch < 3 && r.aero?.act !== "rights" && Math.abs(r.face) < 1 ? 1 : 0,
    })),
    { run } = last(all);
  assert.ok(all.some((s) => s.began === "rights"));
  assert.ok(
    Math.abs(wrap(run.face - Math.PI)) < 0.1 && Math.abs(run.pitch) < 0.35 && run.aero?.roll === 0 && run.lift > 700,
    `${run.face} ${run.pitch} ${run.lift}`,
  );
});
test("let go on the way down it comes round by itself", () => {
  let went = false;
  const all = goes(up(500), 9, (_, r) => {
    went ||= r.pitch >= 3.8;
    return { pull: went ? 0 : 1 };
  });
  assert.ok(!last(all).run.down && least(all) > 300 && Math.abs(last(all).run.pitch) < 0.2, `${least(all)}`);
});
test("low down it never comes near the ground, at any speed and however long he holds it", () => {
  for (const v of [90, 140, 210, 305, 460])
    for (const lift of [10, 40, 80, 120, 200, 400]) {
      const all = goes(up(lift, v), 30, () => ({ pull: 1 }));
      assert.ok(
        least(all) >= Math.min(lift - 0.5, stunts.loop.clear),
        `${v} m/s at ${lift} m came down to ${least(all)}`,
      );
    }
});
test("with a tower on the way down it rolls out at the top", () => {
  const all = goes(
    up(300),
    7,
    (t) => ({ pull: t < 5 ? 1 : 0 }),
    {},
    (ahead, lift) => ground(ahead, lift) && (ahead >= 0 || lift > 360),
  );
  assert.ok(all.some((s) => s.began === "rights") && last(all).run.lift > 360);
});
test("where it may not fly there is no loop, no roll and no brake", () => {
  const all = goes(up(500), 5, () => ({ pull: 1, roll: 1, brake: true }), {}, ground, false);
  assert.ok(all.every((s) => s.began === null));
  assert.equal(
    fits(up(500), helm, Math.PI, () => false),
    false,
  );
});
test("under the ceiling and at it he can always go over, and comes back under it", () => {
  const { ceiling } = crafts.fighter.air;
  for (const lift of [600, 1200, ceiling])
    assert.ok(
      goes(up(lift, 300), 6, () => ({ pull: 1 })).some((s) => s.began === "loop"),
      `${lift}`,
    );
  assert.ok(Math.abs(last(goes(up(ceiling + 400), 90, () => ({}))).run.lift - ceiling) < 60);
});
test("the brake takes 200 m/s down to 60 in a second and a half, nose up, a little lower, and gives it back", () => {
  const all = goes(up(500), 5.2, () => ({ brake: true })),
    at = (t: number): Run => all[Math.round(t / DT)].run;
  assert.ok(
    Math.abs(at(1.6).v - 60) < 2 && (at(1.6).aero?.nose ?? 0) > 1.15 && (at(1.6).aero?.flaps ?? 0) === 1,
    `${at(1.6).v}`,
  );
  assert.ok(500 - at(2).lift > 8 && 500 - at(2).lift < 30, `${at(2).lift}`);
  assert.ok(at(2.9).aero?.nose === 0 && at(3).v < 140 && at(5.1).v > 190, `${at(3).v} ${at(5.1).v}`);
  assert.equal(all.filter((s) => s.began === "brake").length, 1);
  assert.equal(goes(up(500), 12, () => ({ brake: true })).filter((s) => s.began === "brake").length, 3);
});
test("whoever is close behind at the same speed is ahead of him then, for three seconds", () => {
  const all = goes(up(500), 5, () => ({ brake: true })),
    him = (t: number): number => -120 + 200 * t,
    before = all.filter((s) => him(s.t) > s.ahead + 20 && him(s.t) < s.ahead + 900);
  assert.ok(before.length * DT > 3, `${before.length * DT}`);
});
test("a roll goes once round to its side and leaves the way as it was", () => {
  for (const side of [1, -1] as const) {
    const all = goes(up(500), 2, (t) => ({ roll: t === 0 ? side : 0 })),
      turns = all.map((s) => s.run.aero?.roll ?? 0);
    assert.ok(
      side * turns.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0) > 6 && turns[turns.length - 1] === 0,
    );
    assert.ok(all.every((s) => s.run.slip * side <= 0) && Math.abs(last(all).run.lift - 500) < 5);
  }
});
test("two taps to the same side in time are a roll; one, two slow ones or one to each side are steering", () => {
  const rolls = (...sides: [side: number, until: number][]): number[] => {
    let taps: Taps = { on: 0, last: 0, at: -9 },
      k = 0;
    const out: number[] = [];
    for (let t = 0; k < sides.length; t += DT) {
      if (t > sides[k][1]) {
        k += 1;
        continue;
      }
      const n = tapped(taps, sides[k][0], t);
      taps = n.taps;
      if (n.roll) out.push(n.roll);
    }
    return out;
  };
  assert.deepEqual(rolls([1, 0.08], [0, 0.16], [1, 0.5], [0, 1]), [1]);
  assert.deepEqual(rolls([-1, 0.08], [0, 0.16], [-1, 0.24], [0, 0.32], [-1, 0.4], [0, 1]), [-1]);
  assert.deepEqual(rolls([1, 0.3], [0, 0.5], [1, 0.8], [0, 1]), []);
  assert.deepEqual(rolls([1, 0.08], [0, 0.16], [-1, 0.24], [0, 1]), []);
});
