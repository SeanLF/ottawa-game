import assert from "node:assert/strict";
import { test } from "node:test";
import {
  beside,
  heads,
  type Keeps,
  keeps,
  keepsPace,
  keepUp,
  lagOf,
  slides,
  type Spot,
  tarries,
  tucks,
  yields,
} from "./beside.ts";
import { gait, walks } from "./gait.ts";

const near = (a: number, b: number, by: number) => {
  assert.ok(Math.abs(a - b) < by, `${a} against ${b}`);
};
test("a positive side is to the right of somebody walking north", () => {
  const [x, y] = beside({ x: 0, y: 0, face: Math.PI / 2 }, 0.7, 0);
  near(x, 0.7, 1e-9);
  near(y, 0, 1e-9);
});
test("back is behind", () => {
  const [x, y] = beside({ x: 0, y: 0, face: 0 }, 0, 0.8);
  near(x, -0.8, 1e-9);
  near(y, 0, 1e-9);
});
test("a companion stays within reach of a hand through a corner and never jumps", () => {
  const lead = { x: 0, y: 0, face: 0, pace: 1 };
  let own: Spot = { x: 0, y: 0.56, face: 0 };
  for (let k = 0; k < 600; k += 1) {
    lead.face += k > 200 && k < 260 ? 1.57 / 60 : 0;
    lead.x += (Math.cos(lead.face) * 1) / 60;
    lead.y += Math.sin(lead.face) / 60;
    const next = keepUp(own, lead, -0.56, 0, 1 / 60, () => true);
    assert.ok(Math.hypot(next.x - own.x, next.y - own.y) < 0.07);
    own = next;
    if (k > 60) {
      const d = Math.hypot(own.x - lead.x, own.y - lead.y);
      assert.ok(d > 0.48 && d < 0.64, d.toFixed(2));
    }
  }
});
test("where there is no room beside, the companion falls in behind", () => {
  const lead = { x: 0, y: 0, face: 0, pace: 0 };
  let own: Spot = { x: 0, y: -0.7, face: 0 };
  for (let k = 0; k < 300; k += 1) own = keepUp(own, lead, 0.7, 0, 1 / 60, (_, y) => y > -0.4);
  near(own.x, -0.8, 0.05);
  assert.ok(own.y > -0.3);
});
test("whoever hears a bell steps to the side they already stand on", () => {
  const by = { x: 0, y: 0, dx: 1, dy: 0, left: 2 };
  assert.ok(yields({ x: 5, y: 0.3 }, by)[1] > 0);
  assert.ok(yields({ x: 5, y: -0.3 }, by)[1] < 0);
});
const DT = 1 / 30;
interface Walker {
  x: number;
  y: number;
  face: number;
  v: number;
}
/** Somebody who keeps company with one who goes as `leads` says. Gives how he went. */
const goes = (
  leads: (t: number, l: Walker) => { face: number; v: number },
  seconds: number,
  side = 0.75,
  back = 0,
  fits: (t: number) => boolean = () => true,
): { me: Walker[]; lead: Walker[]; k: Keeps } => {
  const k = keeps(),
    g = gait(),
    l: Walker = { x: 0, y: 0, face: 0, v: 0 },
    [x, y] = beside(l, side, back),
    p: Walker = { x, y, face: 0, v: 0 },
    me: Walker[] = [],
    lead: Walker[] = [];
  for (let t = 0; t < seconds; t += DT) {
    Object.assign(l, leads(t, l));
    l.x += Math.cos(l.face) * l.v * DT;
    l.y += Math.sin(l.face) * l.v * DT;
    const at = { x: l.x, y: l.y, face: heads(k, l.face, l.v, back, DT) },
      over = side * k.over,
      [tx, ty] = tucks(k, fits(t), t, DT) ? beside(at, over * 0.15, Math.abs(back) + 0.8) : beside(at, over, back),
      { way, pace } = keepsPace(k, tx - p.x, ty - p.y, l.v, 1.2, t, DT);
    p.face = walks(g, p.face, way, pace, Math.cos(way) * pace, Math.sin(way) * pace, t, DT);
    p.v = g.v;
    p.x += Math.cos(p.face) * p.v * DT;
    p.y += Math.sin(p.face) * p.v * DT;
    me.push({ ...p });
    lead.push({ ...l });
  }
  return { me, lead, k };
};
const wavers = (trace: Walker[]): number => {
  let most = 0;
  const n = Math.round(2 / DT);
  for (let k = 0; k < trace.length; k += 1) {
    const w = trace.slice(k, k + n).map(({ face }) => face);
    let up = 0,
      down = 0,
      low = w[0],
      high = w[0];
    for (const f of w) {
      low = Math.min(low, f);
      high = Math.max(high, f);
      up = Math.max(up, f - low);
      down = Math.max(down, high - f);
    }
    most = Math.max(most, Math.min(up, down));
  }
  return most;
};
const stands = (trace: Walker[]): number[] => {
  const out: number[] = [];
  let n = 0;
  for (const { v } of trace)
    if (v === 0) n += 1;
    else {
      if (n) out.push(n * DT);
      n = 0;
    }
  return out.slice(1);
};
test("whoever keeps company stands still while the other stands and looks round", () => {
  const { me } = goes((t) => (t < 3 ? { face: 0, v: 1.2 } : { face: Math.sin(t * 1.3) * 2, v: 0 }), 14),
    late = me.slice(Math.round(5 / DT));
  assert.ok(late.every(({ v }) => v === 0));
  assert.ok(wavers(late) < 0.01);
});
test("a place that is free one moment and taken the next does not pull anybody to and fro", () => {
  for (const every of [0.1, 0.4, 1]) {
    let had = false,
      changes = 0;
    const k = keeps();
    for (let t = 0; t < 12; t += DT) {
      const now = tucks(k, Math.floor(t / every) % 2 === 0, t, DT);
      changes += Number(now !== had);
      had = now;
    }
    assert.ok(changes <= 12 / 1.5, `${every}: ${changes}`);
  }
  const { me } = goes(
    () => ({ face: 0, v: 1.2 }),
    20,
    0.75,
    0,
    (t) => Math.floor(t / 0.2) % 2 === 0,
  );
  assert.ok(wavers(me) < 0.05);
});
test("beside somebody who comes to a corner, turns back, and stops now and then he stays near, does not waver, and stands properly", () => {
  for (const [side, back] of [
    [0.75, 0],
    [-0.6, 2.2],
    [0.36, 0.85],
  ]) {
    const corner = goes(
        (t, l) => ({ face: Math.min(Math.PI / 2, Math.max(0, (t - 4) * 1.9)), v: t > 4 && l.face < 1.5 ? 0.6 : 1.2 }),
        16,
        side,
        back,
      ),
      turn = goes(
        (t) => ({ face: Math.min(Math.PI, Math.max(0, (t - 4) * 1.9)), v: t > 4 && t < 5.7 ? 0 : 1.2 }),
        20,
        side,
        back,
      ),
      halting = goes((t) => ({ face: 0, v: t % 4 < 1 ? 0 : 1.2 }), 24, side, back);
    for (const [name, { me, lead }] of Object.entries({ corner, turn, halting })) {
      assert.ok(wavers(me) < 0.5, `${name} ${side} ${back}: ${wavers(me).toFixed(2)}`);
      const a = me[me.length - 1],
        b = lead[lead.length - 1];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < Math.hypot(side, back) + 1);
      assert.ok(
        stands(me).every((s) => s > 0.75),
        stands(me)
          .map((s) => s.toFixed(1))
          .join(" "),
      );
    }
  }
});
test("a group behind its guide is not taken for one that is held up", () => {
  assert.equal(tarries(lagOf(Math.hypot(0.6, 2.2), -0.6, 2.2)), 1);
  assert.ok(tarries(lagOf(5, -0.6, 2.2)) < 0.5);
});
test("a child who changes from beside to behind walks there and is not pushed sideways", () => {
  const lead = { x: 0, y: 0, face: 0, pace: 1 },
    k = keeps();
  let own: Spot = { x: 0, y: 0.52, face: 0 },
    least = 1;
  for (let t = 0; t < 12; t += 1 / 60) {
    lead.x += 1 / 60;
    const was = own;
    tucks(k, t < 2 || t > 6, t, 1 / 60);
    own = keepUp(own, lead, ...slides(k, -0.52, 0, 1 / 60), 1 / 60, () => true);
    assert.ok(Math.abs(own.y - was.y) * 60 < 0.45 && own.x > was.x && Math.abs(own.face) < 0.01);
    least = Math.min(least, own.y);
  }
  assert.ok(least < 0.1);
  const [x, y] = beside(lead, -0.52, 0);
  near(own.x, x, 0.25);
  near(own.y, y, 0.02);
});
