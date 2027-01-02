import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../../base/core/angle-wrap.ts";
import { kindAt, type When } from "./crowd-types.ts";

import { ROWS } from "./habits.ts";
import { type Asks, backwards, facesHim, HURRY, retreats } from "./reporter-animations.ts";
import { dresses, table } from "./suits.ts";
import { beside, heads, keeps, keepsPace, narrower } from "./walking-together.ts";

const HILL = [-200, 370],
  WEST = [-305, 308],
  MARKET = [360, 760],
  noon: When = { month: 12, hour: 12, kind: "work", past: false };
const met = ([x, y]: number[], when: When): boolean =>
  Array.from({ length: 400 }, (_, k) => kindAt(x, y, when, k / 400)).includes("politicians");
test("politicians are on the Hill and at West Block on working days only, and not in the 1890s", () => {
  for (const at of [HILL, WEST]) {
    assert.ok(met(at, noon));
    for (const kind of ["saturday", "sunday", "feast"] as const) assert.ok(!met(at, { ...noon, kind }));
    assert.ok(!met(at, { ...noon, hour: 22 }));
    assert.ok(!met(at, { ...noon, past: true }));
  }
  assert.ok(!met(MARKET, noon));
});
test("reporters go before a politician and face him, two staff keep beside him, and there is one such group at a time", () => {
  const rows = ROWS.filter((r) => r.of === "politicians");
  assert.ok(rows.some((r) => r.who.some((w) => backwards(w.act ?? ""))));
  for (const { who, once } of rows) {
    assert.ok(once);
    assert.equal(who[0].as, "suit");
    assert.equal(who.filter((w, k) => k && (w.back ?? 0) >= 0).length, 2);
    for (const w of who)
      if (w.act?.startsWith("asks")) {
        assert.ok((w.back ?? 0) <= -1);
        if (backwards(w.act)) assert.ok(narrower(w.side ?? 0, w.back ?? 0)[1] < 0, "he never has to run round him");
      }
  }
});
test("the suits are dark, and in winter there is a coat over them", () => {
  const light = (c: number): number => Math.max(c >> 16, (c >> 8) & 255, c & 255);
  for (const chill of [0, 1]) for (const { wear } of dresses(chill)) assert.ok(light(wear[0]) < 64);
  assert.notEqual(dresses(0)[0].model, dresses(1)[0].model);
  assert.equal(new Set(table.people.map((p) => p.body)).size, table.people.length);
});
test("a politician who turns back has his reporters before him again soon, facing him, and none of them spins", () => {
  const dt = 1 / 60,
    v = 1.05,
    him = { x: 0, y: 0, face: 0 },
    p = { x: 1.55, y: 0.55 },
    k = keeps(),
    s: Asks = { ahead: true, goes: 0 };
  let face = Math.PI,
    behind = 0,
    last = 0;
  for (let t = 0; t < 26; t += dt) {
    if (t > 6) him.face = Math.min(Math.PI, him.face + 2 * dt);
    him.x += Math.cos(him.face) * v * dt;
    him.y += Math.sin(him.face) * v * dt;
    const way = heads(k, him.face, v, -1.55, dt),
      [gx, gy] = beside({ ...him, face: way }, 0.55 * k.over, -1.55),
      to = keepsPace(k, gx - p.x, gy - p.y, v, s.ahead ? v : HURRY, t, dt);
    s.goes = wrap(s.goes + Math.max(-2 * dt, Math.min(2 * dt, wrap(to.way - s.goes))));
    p.x += Math.cos(s.goes) * to.pace * dt;
    p.y += Math.sin(s.goes) * to.pace * dt;
    const along = (p.x - him.x) * Math.cos(way) + (p.y - him.y) * Math.sin(way),
      next = facesHim(s, face, along, Math.atan2(him.y - p.y, him.x - p.x), dt);
    assert.ok(Math.abs(wrap(next - face)) < 3.3 * dt);
    face = next;
    if (t > 1 && t < 6) assert.ok(retreats(s, face) && along > 1);
    if (along < 0.8) {
      behind += dt;
      last = t;
    }
    if (t > last + 1.5 && t > 9)
      assert.ok(
        retreats(s, face) && Math.abs(wrap(Math.atan2(him.y - p.y, him.x - p.x) - face)) < 0.7,
        `at ${t.toFixed(1)}`,
      );
  }
  assert.ok(behind > 0.5 && last < 14, `${behind.toFixed(1)} ${last.toFixed(1)}`);
});
