import assert from "node:assert/strict";
import { test } from "node:test";
import { clears, type Shy, tarries } from "./beside.ts";
import { alongOf, type Round } from "./berth.ts";
import { type Gait, gait, gives, skirts, sideOf, walks } from "./gait.ts";
import { orca } from "./orca.ts";

const DT = 1 / 30,
  SKIN = 0.27,
  BODY = 1.6,
  avoid = orca();
interface Body {
  x: number;
  y: number;
  face: number;
  way: number;
  pace: number;
  g: Gait;
  own: number;
}
const who = (x: number, y: number, way: number, own = 0): Body => ({
  x,
  y,
  face: way,
  way,
  pace: 1.25,
  g: gait(),
  own,
});
const inside = (p: { x: number; y: number }, rounds: readonly Round[], by = 0): boolean =>
  rounds.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.r + by);
/** Everybody takes one step among the others and among what stands or rolls there. */
const step = (all: Body[], rounds: readonly Round[], t: number, shy: Shy | null = null): void => {
  for (const p of all) {
    const wish = p.way;
    if (!shy) gives(p.g, t, p.own, () => sideOf(p.x, p.y, wish, (x, y) => !inside({ x, y }, rounds, 0.3)));
    const [gx, gy] = shy ? clears(Math.cos(wish), Math.sin(wish), p, shy) : [Math.cos(wish), Math.sin(wish)],
      goal = Math.atan2(gy, gx),
      pace = shy ? 1.7 : p.pace,
      way = p.g.round
        ? skirts(p.g, goal, DT, (a) =>
            [0.6, 1.2, 1.8].every((d) => !inside({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }, rounds, 0.3)),
          )
        : goal;
    avoid.begin(p.x, p.y, p.g.vx, p.g.vy);
    for (const q of rounds)
      if (Math.hypot(q.x - p.x, q.y - p.y) < q.r + 2.6) avoid.near(q.x, q.y, q.vx, q.vy, q.r + SKIN, 1, 1, true);
    for (const o of all)
      if (o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 4) avoid.near(o.x, o.y, o.g.vx, o.g.vy, 0.55, 0.5, 1.3);
    const free = avoid.solve(Math.cos(way) * pace, Math.sin(way) * pace, pace * 1.15);
    p.face = walks(p.g, p.face, way, pace, free.x, free.y, t, DT, 1, shy !== null);
    const x = p.x + Math.cos(p.face) * p.g.v * DT,
      y = p.y + Math.sin(p.face) * p.g.v * DT;
    if (!inside({ x, y }, rounds, 0.12)) {
      p.x = x;
      p.y = y;
    } else p.g.v = 0;
    p.g.vx = Math.cos(p.face) * p.g.v;
    p.g.vy = Math.sin(p.face) * p.g.v;
  }
};
const wagon = (v: number) => ({ x: 6, y: 0, dx: 0, dy: 1, v, front: 6.05, rear: -1.1, wide: 1.75 });
test("nobody fits between the circles of a wagon and its horse", () => {
  const rounds = alongOf(wagon(0), []);
  for (let y = -1; y < 6; y += 0.05) assert.ok(inside({ x: 6, y }, rounds, 0.12), `${y}`);
});
test("who comes to a wagon that stands across his way goes round it and never through it", () => {
  const rounds = alongOf(wagon(0), []),
    all = [who(0, 1, 0), who(-1, 2.5, 0, 3), who(-2, 4, 0, 5)];
  for (let t = 0; t < 40; t += DT) {
    step(all, rounds, t);
    for (const p of all) assert.ok(!inside(p, rounds), `${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }
  for (const p of all) assert.ok(p.x > 9, `${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
});
test("a wagon that rolls by is let past", () => {
  const w = { ...wagon(2.5), y: -12 },
    all = [who(0, 0, 0), who(-0.6, 0.8, 0, 2)];
  for (let t = 0; t < 20; t += DT) {
    w.y += w.v * DT;
    const rounds = alongOf(w, []);
    step(all, rounds, t);
    for (const p of all) assert.ok(!inside(p, rounds, -0.1), `${t.toFixed(1)} s`);
  }
  for (const p of all) assert.ok(p.x > 9);
});
test("a crowd on the rails opens for a tram whose gong rings, before it is there", () => {
  const all = Array.from({ length: 18 }, (_, k) =>
    who(14 + (k % 6) * 1.3, ((k * 7) % 5) * 0.55 - 1.1, (k * 2.4) % 6.28, k),
  );
  let nose = 0;
  for (let t = 0; t < 4.2; t += DT) {
    const near = all.filter((p) => p.x > nose && Math.abs(p.y) < BODY);
    nose += Math.min(5, near.length ? Math.max(0, Math.min(...near.map((p) => p.x)) - nose - 1) * 1.2 : 5) * DT;
    step(all, [], t, { x: nose, y: 0, dx: 1, dy: 0, left: 1.6 });
  }
  for (const p of all) assert.ok(Math.abs(p.y) > BODY * 0.95, p.y.toFixed(2));
});
test("whoever walks ahead waits for the one who is held up, and nobody waits for one who is beside him", () => {
  assert.equal(tarries(0.7), 1);
  let ahead = 0,
    behind = -0.7,
    most = 0;
  for (let t = 0; t < 20; t += DT) {
    ahead += 1.25 * tarries(ahead - behind) * DT;
    if (t < 2 || t > 8) behind += Math.min(1.8, Math.max(0, ahead - 0.7 - behind) * 2) * DT;
    most = Math.max(most, ahead - behind);
  }
  assert.ok(most < 4.3 && ahead - behind < 1.6, `${most.toFixed(1)} ${(ahead - behind).toFixed(1)}`);
});
