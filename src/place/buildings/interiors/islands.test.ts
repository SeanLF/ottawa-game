import assert from "node:assert/strict";
import { test } from "node:test";
import { brook, grove } from "./grove.ts";
import { riders } from "./guests.ts";
import { due, type Island, playing, search, where } from "./islands.ts";
import type { Plan, Segment } from "./plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  plan = await fetch(`${CITY}/indoor`).then(
    (r) => r.json() as Promise<Plan>,
    () => null,
  ),
  skip = plan ? false : "the data server is away";
const islands = (...all: Parameters<typeof search>): Island[] => {
  const work = search(...all);
  while (true) {
    const { done, value } = work.next();
    if (done) return value;
  }
};
const far = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};

test("the wide halls hold a play place, a piano, tables and beds, and none of them blocks a passage", { skip }, () => {
  const p = plan as Plan,
    trees = grove(p),
    kinds = new Set<string>();
  for (const s of p.stories) {
    const all = islands(s, p, trees, brook(s, p, trees)),
      hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)];
    for (const [k, i] of all.entries()) {
      kinds.add(i.kind);
      for (const w of hard) assert.ok(far(w, i.x, i.y) - i.r > 1.5, `${i.kind} at ${i.x},${i.y}`);
      for (const o of all.slice(k + 1)) assert.ok(Math.hypot(o.x - i.x, o.y - i.y) > o.r + i.r + 1.5);
    }
  }
  assert.deepEqual([...kinds].sort(), ["bed", "music", "play", "stall", "tables"]);
});
test("a child on the play house never jumps: every step of a sixtieth of a second is short", () => {
  for (const m of playing({ kind: "play", x: 10, y: -4, z: 3, r: 3.5, turn: 0.7, number: 0 })) {
    let was = where(m, 0);
    for (let t = 1 / 60; t < m.total * 2; t += 1 / 60) {
      const now = where(m, t);
      assert.ok(Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) < 0.06, `${m.legs[now.leg].act} at ${t}`);
      was = now;
    }
  }
});
test("people on an escalator do not all stand alike", { skip }, () => {
  const all = riders(plan as Plan),
    acts = new Map<string, number>();
  for (const r of all) acts.set(r.act, (acts.get(r.act) ?? 0) + 1);
  assert.ok(acts.size >= 5 && Math.max(...acts.values()) < all.length * 0.5, JSON.stringify([...acts]));
});
test("December things stand in December only", () => {
  assert.deepEqual(
    [due(12, 12), due(12, 7), due(-12, 12), due(-12, 7), due(undefined, 3)],
    [true, false, false, true, true],
  );
});
