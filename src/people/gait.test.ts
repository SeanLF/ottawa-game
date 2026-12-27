import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bumps,
  canters,
  picks,
  slips,
  type Gait,
  gait,
  gives,
  halts,
  sideOf,
  skirts,
  turns,
  TURNS,
  walks,
} from "./gait.ts";
import { wrap } from "./gaze.ts";
import { orca } from "./orca.ts";

const DT = 1 / 30,
  one = orca();
interface Stone {
  x: number;
  y: number;
  r: number;
}
interface Trace {
  x: number;
  y: number;
  face: number;
  v: number;
  waits: boolean;
}
/** Somebody who walks along the x axis past `stones`, as on the street. */
const stroll = (
  stones: Stone[],
  seconds: number,
  pulls: (t: number) => [number, number] | null = () => null,
  own = 0,
): { g: Gait; trace: Trace[]; backs: number } => {
  const g = gait(),
    trace: Trace[] = [],
    free = (a: number, b: number) => stones.every((q) => Math.hypot(q.x - a, q.y - b) > q.r + 0.3);
  let x = 0,
    y = 0,
    face = 0,
    home = 0,
    backs = 0;
  for (let t = 1; t < 1 + seconds; t += DT) {
    const does = gives(g, t, own, () => sideOf(x, y, home, free));
    if (does === "back") {
      home += Math.PI;
      backs += 1;
    }
    const way = skirts(g, home, DT, (a) =>
      [0.6, 1.2, 1.8].every((d) => free(x + Math.cos(a) * d, y + Math.sin(a) * d)),
    );
    one.begin(x, y, g.vx, g.vy);
    for (const q of stones) one.near(q.x, q.y, 0, 0, q.r + 0.25, 1, 1, true);
    const { x: gx, y: gy } = pulls(t)
      ? { x: pulls(t)?.[0] ?? 0, y: pulls(t)?.[1] ?? 0 }
      : one.solve(Math.cos(way) * 1.2, Math.sin(way) * 1.2, 1.4);
    face = walks(g, face, way, 1.2, gx, gy, t, DT);
    g.vx = Math.cos(face) * g.v;
    g.vy = Math.sin(face) * g.v;
    x += g.vx * DT;
    y += g.vy * DT;
    trace.push({ x, y, face, v: g.v, waits: g.waits });
  }
  return { g, trace, backs };
};
/** The farthest he turns one way and back again within a second. */
const wavers = (trace: Trace[]): number => {
  let most = 0;
  const n = Math.round(1 / DT);
  for (let k = 0; k < trace.length; k += 1) {
    let up = 0,
      down = 0,
      high = trace[k].face,
      low = trace[k].face;
    for (const { face } of trace.slice(k, k + n)) {
      high = Math.max(high, face);
      low = Math.min(low, face);
      up = Math.max(up, Math.min(face - low, high - trace[k].face));
      down = Math.max(down, high - face);
    }
    most = Math.max(most, Math.min(high - trace[k].face, down), Math.min(trace[k].face - low, up));
  }
  return most;
};

test("with a free way he walks straight on at his pace", () => {
  const { trace } = stroll([], 6),
    last = trace[trace.length - 1];
  assert.ok(Math.abs(last.v - 1.2) < 1e-6 && last.x > 6 && Math.abs(last.y) < 1e-6);
});
test("he goes only where he faces, so his legs never go another way than his body", () => {
  const { trace } = stroll([{ x: 4, y: 0.2, r: 0.8 }], 8);
  for (let k = 1; k < trace.length; k += 1) {
    const { x, y, face, v } = trace[k],
      far = Math.hypot(x - trace[k - 1].x, y - trace[k - 1].y);
    assert.ok(Math.abs(far / DT - v) < 1e-6);
    if (far > 1e-4) assert.ok(Math.abs(wrap(Math.atan2(y - trace[k - 1].y, x - trace[k - 1].x) - face)) < 1e-3);
  }
  assert.ok(trace[trace.length - 1].x > 6);
});
test("a body turns no faster than a person does", () => {
  const { trace } = stroll([], 6, (t) => (Math.floor(t * 5) % 2 ? [1.2, 0] : [-1.2, 0.1]));
  for (let k = 1; k < trace.length; k += 1) assert.ok(Math.abs(trace[k].face - trace[k - 1].face) <= TURNS * DT + 1e-9);
});
test("pulled this way and that he does not turn back within a second", () => {
  for (const every of [0.2, 0.4, 0.7]) {
    const { trace } = stroll([], 12, (t) => (Math.floor(t / every) % 2 ? [0.2, 1.1] : [0.2, -1.1]));
    assert.ok(wavers(trace) < 0.62, `${every}: ${wavers(trace).toFixed(2)}`);
  }
});
test("a real turn holds for a second and then he may turn back", () => {
  const g = gait();
  let face = 0,
    t = 0;
  for (; t < 1; t += DT) face = turns(g, face, 1.5, TURNS, t, DT);
  const had = face;
  for (; t < 1.5; t += DT) face = turns(g, face, 0, TURNS, t, DT);
  assert.ok(had - face < 0.26);
  for (; t < 4; t += DT) face = turns(g, face, 0, TURNS, t, DT);
  assert.ok(Math.abs(face) < 0.01);
});
test("whoever cannot get on stands still and looks where he wants to go", () => {
  const { trace } = stroll([], 2.5, () => [0.05, 0.02]);
  const last = trace[trace.length - 1];
  assert.ok(last.waits && last.v === 0 && Math.abs(last.face) < 0.05);
  for (const { waits, v } of trace.slice(-15)) assert.ok(waits && v === 0);
});
test("after a few seconds he goes round a car that stands in his way, on the shorter side, and walks on", () => {
  const car = Array.from({ length: 6 }, (_, k) => ({ x: 4, y: (k - 1) * 1.3, r: 0.9 })),
    { trace, backs, g } = stroll(car, 22),
    last = trace[trace.length - 1];
  assert.equal(backs, 0);
  assert.ok(last.x > 7 && g.round === 0, `${last.x.toFixed(1)}, ${last.y.toFixed(1)}`);
  assert.ok(Math.min(...trace.map(({ y }) => y)) < -2 && Math.max(...trace.map(({ y }) => y)) < 0.5);
  for (const { x, y } of trace) for (const q of car) assert.ok(Math.hypot(q.x - x, q.y - y) > q.r + 0.1);
  assert.ok(wavers(trace) < 0.62, wavers(trace).toFixed(2));
});
test("where there is no way round he turns back once, for good", () => {
  const wall = Array.from({ length: 40 }, (_, k) => ({ x: 4, y: (k - 20) * 1.2, r: 0.9 })),
    { trace, backs } = stroll(wall, 30);
  assert.equal(backs, 1);
  assert.ok(trace[trace.length - 1].x < -10);
});
test("closed in on all sides he stands most of the time instead of treading on the spot", () => {
  const ring = Array.from({ length: 14 }, (_, k) => ({
      x: Math.cos((k / 14) * 6.2832) * 1.9,
      y: Math.sin((k / 14) * 6.2832) * 1.9,
      r: 0.9,
    })),
    { trace, backs } = stroll(ring, 40);
  assert.ok(backs <= 1);
  assert.ok(
    trace.filter(({ v }) => v === 0).length > trace.length * 0.75,
    (trace.filter(({ v }) => v === 0).length / trace.length).toFixed(2),
  );
  assert.ok(wavers(trace) < 0.62);
});
test("the shorter side is taken, and none where both are shut", () => {
  const free = (from: number, to: number) => (x: number, y: number) => !(x > 1 && x < 3 && y > from && y < to);
  assert.equal(sideOf(0, 0, 0, free(-5, 1.5)), 1);
  assert.equal(sideOf(0, 0, 0, free(-1.5, 5)), -1);
  assert.equal(sideOf(0, 0, 0, free(-50, 50)), 0);
});
test("told to stand he forgets where he wanted to go", () => {
  const g = { ...gait(), v: 1, waits: true, round: 1 as const };
  halts(g);
  assert.deepEqual([g.v, g.waits, g.round], [0, false, 0]);
});
test("a horse needs room to turn, the more the faster it goes, and never goes sideways", () => {
  const turn = (v: number): number => {
    const g = { ...gait(), v };
    let face = 0,
      x = 0,
      y = 0,
      far = 0;
    for (let t = 0; t < 8 && face < Math.PI / 2 - 0.02; t += DT) {
      face = canters(g, face, Math.PI / 2, v, DT);
      x += Math.cos(face) * g.v * DT;
      y += Math.sin(face) * g.v * DT;
      far = Math.max(far, x);
    }
    assert.ok(face > 1.5);
    return far;
  };
  assert.ok(turn(12) > turn(5) && turn(5) > turn(1.6), [12, 5, 1.6].map((v) => turn(v).toFixed(1)).join(" "));
});
test("it gathers speed and is reined in like a horse", () => {
  const g = gait();
  let t = 0;
  while (g.v < 11.9) {
    canters(g, 0, 0, 12, DT);
    t += DT;
  }
  assert.ok(t > 2 && t < 4, t.toFixed(1));
  while (g.v > 0) {
    canters(g, 0, 0, 0, DT);
    t += DT;
  }
  assert.ok(t < 6);
});
test("a horse finds its way round a wagon that stands across the street, at a trot and at a gallop", () => {
  const free = (x: number, y: number): boolean => Math.abs(x) > 1.6 || Math.abs(y) > 3;
  for (const pace of [3, 7, 15])
    for (const from of [-2.9, 0.3, 2.8]) {
      const g = gait(),
        p = { x: -25, y: from };
      let face = 0,
        t = 0,
        still = 0;
      for (; t < 30 && p.x < 12; t += DT) {
        face = canters(g, face, picks(p.x, p.y, Math.atan2(-p.y, 25 - p.x), face, g.v, free), pace, DT);
        const to = slips(p.x, p.y, Math.cos(face) * g.v * DT, Math.sin(face) * g.v * DT, free);
        if (to) {
          [p.x, p.y] = to;
          if (!to[2]) g.v *= 1 - DT * 5;
        } else g.v = 0;
        still = g.v > 0.2 ? 0 : still + DT;
        assert.ok(still < 1.5, `${pace} m/s: stuck at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`);
      }
      assert.ok(p.x >= 12, `${pace} m/s`);
    }
});
test("whoever comes to a stand stands for most of a second, even where the way opens and shuts", () => {
  for (const every of [0.15, 0.4, 0.9]) {
    const { trace } = stroll([], 20, (t) => (Math.floor(t / every) % 2 ? [1.2, 0] : [0, 0]));
    let n = 0;
    const all: number[] = [];
    for (const { v } of trace)
      if (v === 0) n += 1;
      else {
        if (n) all.push(n * DT);
        n = 0;
      }
    assert.ok(
      all.slice(1).every((s) => s > 0.75),
      `${every}: ${all.map((s) => s.toFixed(2)).join(" ")}`,
    );
  }
});
test("a side once chosen is kept for a second and a half", () => {
  const g = { ...gait(), round: 1 as const };
  let t = 0;
  for (; g.round && t < 9; t += DT) skirts(g, 0, DT, () => true);
  assert.ok(t > 1.45 && t < 1.7, t.toFixed(2));
});
test("whoever walks into something he did not see stops, and soon looks for a way round it", () => {
  const g = gait();
  let found = 0;
  for (let t = 10; t < 18 && !found; t += DT) {
    walks(g, 0, 0, 1.2, 1.2, 0, t, DT);
    if (g.v > 0.3) bumps(g, t);
    if (gives(g, t, 0, () => 1) === "round") found = t;
  }
  assert.ok(found > 10 && found < 16, found.toFixed(1));
});
test("whoever is frightened does not wait before he goes", () => {
  const g = gait();
  g.stopped = 5;
  let t = 5;
  for (; g.v < 0.5 && t < 7; t += DT) walks(g, 0, 0, 1.4, 1.4, 0, t, DT, 1.5);
  assert.ok(t < 5.4, t.toFixed(2));
});
