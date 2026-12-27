import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "./courts.json" with { type: "json" };
import { advance, ballAt, type Contact, joins, match, placeOf, share, stanceOf, type Swing, swings } from "./rally.ts";

const lots = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const swing = (frame: number, frames: number, at: Contact["at"], from: number[], to: number[]): Contact => ({
  frame,
  frames,
  fps: 100 / 3,
  at,
  path: Array.from({ length: frames }, (_, k) =>
    k < frame
      ? [from[0] * (1 - k / frame), from[1] * (1 - k / frame)]
      : [(to[0] * (k - frame)) / (frames - 1 - frame), (to[1] * (k - frame)) / (frames - 1 - frame)],
  ),
});
const tennis: Record<Swing, Contact> = {
  forehand: swing(13, 36, [-1.05, 0.76, -0.16], [0.31, -0.37], [-0.44, 0.3]),
  backhand: swing(10, 33, [0.68, 0.94, 0.01], [-0.29, -0.24], [0.29, 0.35]),
};
const near = (own: Record<Swing, Contact>): Record<Swing, Contact> => ({
  forehand: { ...own.forehand, at: [-0.85, 0.83, -0.05] },
  backhand: { ...own.backhand, at: [0.45, 0.95, 0.1] },
});
const courts = {
  tennis: { long: 23.77, wide: 8.23, net: 1.07, ends: 17.5, sides: 8.5 },
  pickleball: { long: 13.41, wide: 6.1, net: 0.92, ends: 9.2, sides: 4.6 },
};
const games = (["tennis", "pickleball"] as const).flatMap((sport) =>
  [2, 4].flatMap((many) => [1, 2, 3, 4, 5, 6].map((seed) => ({ sport, many, seed }))),
);
const watch = (
  each: (now: { t: number; m: ReturnType<typeof match>; sport: "tennis" | "pickleball"; name: string }) => void,
  step = 0.02,
  long = 90,
) => {
  for (const { sport, many, seed } of games) {
    const chance = lots(seed * 7919),
      own = sport === "tennis" ? tennis : near(tennis),
      m = match(
        courts[sport],
        rules.play[sport],
        rules.play,
        Array.from({ length: many }, () => own),
        chance,
      );
    for (let t = 0; t < long; t += step) {
      advance(m, t, chance);
      each({ t, m, sport, name: `${sport} ${many} ${seed} at ${t.toFixed(2)}` });
    }
  }
};
test("the racket meets the ball: the hitter stands so that the contact point of the swing lies on the ball", () => {
  let seen = 0;
  watch(({ m, name }) => {
    const { at, who, how, spot } = m.next,
      p = m.players[who],
      ball = ballAt(m, at) as number[],
      {
        at: [x, y],
        act,
        k,
      } = stanceOf(p, at),
      {
        at: [left, , ahead],
        frame,
      } = p.swings[how];
    if (m.arcs[m.arcs.length - 1].to < at - 1e-6) return;
    seen += 1;
    assert.equal(act, how, name);
    assert.ok(Math.abs(k - frame) < 1e-6, name);
    assert.ok(
      Math.hypot(x - p.side * ahead - ball[0], y - p.side * left - ball[1], ball[2] - spot[2]) < 0.02,
      `${name}: ${[x, y, ...ball, ...spot]}`,
    );
  }, 0.5);
  assert.ok(seen > 2000, String(seen));
});
test("a ball that is hit back went over the net and bounced once inside the lines", () => {
  watch(({ m, sport, name }) => {
    const { long, wide, net } = courts[sport],
      at = m.arcs.findIndex((a) => Math.abs(a.to - m.next.at) < 1e-6),
      [a, b] = [m.arcs[at - 1], m.arcs[at]];
    if (!a || !b || Math.sign(a.at[0]) === Math.sign(b.at[0])) return;
    const s = a.from + Math.abs(a.at[0] / a.go[0]);
    assert.ok(placeOf(a, s)[2] > net + 0.1, name);
    assert.ok(Math.abs(b.at[0]) < long / 2 && Math.abs(b.at[1]) < wide / 2 + 0.05, `${name} bounce at ${b.at}`);
  }, 0.5);
});
test("players stay on their side, never jump and never run faster than people do", () => {
  const last = new Map<object, { t: number; at: number[] }>();
  let most = 0;
  watch(({ t, m, sport, name }) => {
    for (const p of m.players) {
      const { at } = stanceOf(p, t),
        was = last.get(p),
        { ends } = courts[sport];
      assert.ok(at[0] * p.side > 0.5 && Math.abs(at[0]) < ends, `${name}: ${at}`);
      if (was) {
        const fast = Math.hypot(at[0] - was.at[0], at[1] - was.at[1]) / (t - was.t);
        most = Math.max(most, fast);
        assert.ok(fast < 5.2, `${name}: ${fast.toFixed(1)} m/s ${JSON.stringify(p.legs.slice(-4))}`);
      }
      last.set(p, { t, at });
    }
  });
  assert.ok(most > 1.5);
});
test("the ball moves without a gap from the toss to the end of the point and stays inside the fence", () => {
  const last = new Map<object, { t: number; at: number[]; arcs: number }>();
  watch(({ t, m, sport, name }) => {
    const at = ballAt(m, t),
      was = last.get(m),
      { ends, sides } = courts[sport];
    if (!at) return;
    assert.ok(
      at.every(Number.isFinite) && Math.abs(at[0]) < ends && Math.abs(at[1]) < sides && at[2] > 0.01,
      `${name}: ${at}`,
    );
    const toss = m.arcs.some((a) => a.from > t - 0.05 && a.from <= t && Math.abs(a.at[2] - 1.05) < 1e-6);
    if (was && !toss)
      assert.ok(
        Math.hypot(at[0] - was.at[0], at[1] - was.at[1], at[2] - was.at[2]) / (t - was.t) < 32,
        `${name}: ${was.at} to ${at}`,
      );
    last.set(m, { t, at, arcs: 0 });
  });
});
test("a point has several strokes, and then somebody misses", () => {
  const chance = lots(77),
    m = match(courts.tennis, rules.play.tennis, rules.play, [tennis, tennis], chance);
  let most = 0,
    points = 0,
    was = 0;
  for (let t = 0; t < 600; t += 0.1) {
    advance(m, t, chance);
    if (m.strokes < was) points += 1;
    was = m.strokes;
    most = Math.max(most, m.strokes);
  }
  assert.ok(points > 15 && points < 80, String(points));
  assert.ok(most > 6, String(most));
});
test("nobody plays in winter, in the rain or in the dark, and lamps carry on the evening", () => {
  const now = (month: number, hour: number, night: number, light: boolean, rain = 0) =>
    share(rules.play, month, hour, night, light, rain);
  assert.equal(now(1, 18, 0, true), 0);
  assert.equal(now(7, 18, 0, true, 0.6), 0);
  assert.equal(now(9, 20.5, 0.9, false), 0);
  assert.ok(now(9, 20.5, 0.9, true) > 0.2);
  assert.ok(now(7, 18.5, 0, false) > now(7, 13, 0, false));
});
const against = (
  sport: "tennis" | "pickleball",
  many: number,
  seed: number,
  at: [number, number],
  good: number,
  each: (t: number, m: ReturnType<typeof match>, hit: boolean) => void,
  long = 300,
) => {
  const chance = lots(seed * 104729),
    own = sport === "tennis" ? tennis : near(tennis),
    m = match(
      courts[sport],
      rules.play[sport],
      rules.play,
      Array.from({ length: many }, () => own),
      chance,
    );
  let pressed = -9;
  for (let t = 0; t < long; t += 0.02) {
    advance(m, t, chance);
    if (Math.abs(t - 7.3) < 0.01) joins(m, at[0] < 0 ? -1 : 1, at, t);
    const ball = ballAt(m, t),
      you = m.players.find((p) => p.you);
    let hit = false;
    if (
      you &&
      ball &&
      m.waits &&
      t - pressed > 0.5 &&
      ball[0] * you.side > 0 &&
      Math.hypot(ball[0] - at[0], ball[1] - at[1]) < 1.8
    ) {
      pressed = t;
      if (chance() < good) hit = Boolean(swings(m, t, (chance() - 0.5) * 7, chance));
    }
    each(t, m, hit);
  }
  return m;
};
test("whoever stands still at the base line gets every ball within reach, and a good swing sends it back", () => {
  for (const sport of ["tennis", "pickleball"] as const)
    for (const many of [2, 4])
      for (const seed of [1, 2, 3]) {
        let hits = 0,
          feeds = 0,
          had = false;
        const { long } = courts[sport],
          m = against(sport, many, seed, [seed % 2 ? long / 2 + 0.6 : -long / 2, 0.5], 1, (_, now, hit) => {
            hits += hit ? 1 : 0;
            if (now.waits && !had) feeds += 1;
            had = Boolean(now.waits);
          });
        assert.ok(hits > 20 && hits >= feeds - 1, `${sport} ${many} ${seed}: ${hits} of ${feeds}`);
        assert.equal(m.won.they, 0);
        assert.ok(m.won.you > 2, String(m.won.you));
      }
});
test("whoever never swings loses each point and gets a new ball soon after", () => {
  let last = 0,
    wait = 0,
    had = false;
  const m = against("tennis", 2, 5, [12.5, 0], 0, (t, now) => {
    if (now.waits && !had) {
      if (last) wait = Math.max(wait, t - last);
      last = t;
    }
    had = Boolean(now.waits);
  });
  assert.equal(m.won.you, 0);
  assert.ok(m.won.they > 20, String(m.won.they));
  assert.ok(wait < 14, String(wait));
});
test("a ball played by the person at the keys flies on from the racket without a jump", () => {
  let was: number[] | null = null;
  against("tennis", 2, 9, [-12.2, 0], 0.8, (t, m) => {
    const at = ballAt(m, t),
      toss = m.arcs.some((a) => a.from > t - 0.05 && a.from <= t && Math.abs(a.at[2] - 1.05) < 1e-6);
    if (at && was && !toss)
      assert.ok(Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]) < 0.64, `${t}: ${was} to ${at}`);
    was = at;
  });
});
