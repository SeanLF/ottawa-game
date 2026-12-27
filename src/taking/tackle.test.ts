import assert from "node:assert/strict";
import { test } from "node:test";
import law from "./law.json" with { type: "json" };
import { canters, gait, REINED } from "../people/gait.ts";
import { before, type Dive, grabs, jumps, lying, meets, rein, rider, type Riding, tasks } from "./tackle.ts";

const rules = law.tackle,
  RUNS = law.numbers.runs,
  DT = 1 / 60;
/** A Mountie runs at somebody who does what `him` says, and jumps when he may. */
const chase = (
  him: (t: number, jumped: number | null) => { vx: number; vy: number; high?: number },
  from = { x: -6, y: 0 },
  seconds = 6,
): "got" | "missed" | "never" => {
  const p = { ...from },
    me = { x: 0, y: 0 };
  let dive: Dive | null = null;
  for (let t = 0; t < seconds; t += DT) {
    const { vx, vy, high = 0 } = him(t, dive ? t - dive.since : null);
    me.x += vx * DT;
    me.y += vy * DT;
    if (dive) {
      if (lying(dive, t, rules) !== "flies") return "missed";
      p.x += Math.cos(dive.way) * rules.flies * DT;
      p.y += Math.sin(dive.way) * rules.flies * DT;
      if (grabs(dive, p, me, high, t, rules)) return "got";
      continue;
    }
    const at = meets(p, me, vx, vy, RUNS),
      far = Math.hypot(at.x - p.x, at.y - p.y) || 1,
      way = jumps(p, me, vx, vy, rules);
    if (way !== null) dive = { since: t, way, got: null };
    else {
      p.x += ((at.x - p.x) / far) * RUNS * DT;
      p.y += ((at.y - p.y) / far) * RUNS * DT;
    }
  }
  return "never";
};
test("the line meets him who runs across, and is no longer than it must be", () => {
  const at = meets({ x: 0, y: 0 }, { x: 0, y: 6 }, 3, 0, 5);
  assert.ok(Math.abs(at.x - 4.5) < 1e-9 && at.y === 6);
});
test("whoever cannot be caught up is followed to where he will be", () =>
  assert.deepEqual(meets({ x: 0, y: 0 }, { x: 5, y: 0 }, 9, 0, 5, 2), { x: 23, y: 0 }));
test("running straight on he is brought down, along the way and across it", () => {
  assert.equal(
    chase(() => ({ vx: 4.5, vy: 0 })),
    "got",
  );
  assert.equal(
    chase(() => ({ vx: 0, vy: 4 })),
    "got",
  );
});
test("a sharp turn when the Mountie jumps gets him clear", () => {
  for (const side of [1, -1])
    assert.equal(
      chase((_, jumped) => (jumped === null || jumped < 0.12 ? { vx: 4.5, vy: 0 } : { vx: 0, vy: side * 4.5 })),
      "missed",
    );
});
test("a hop over him gets him clear too, but not one that comes too late", () => {
  const hop = (after: number) => (_: number, jumped: number | null) => ({
    vx: 4.5,
    vy: 0,
    high: jumped !== null && jumped > after && jumped < after + 0.5 ? 0.7 : 0,
  });
  assert.equal(chase(hop(0.05)), "missed");
  assert.equal(chase(hop(0.38)), "got");
});
test("nobody jumps at somebody who stands", () =>
  assert.equal(
    chase(() => ({ vx: 0.4, vy: 0 }), { x: -3, y: 0 }, 3),
    "never",
  ));
test("after a miss he lies there, gets up and only then runs again", () => {
  const d: Dive = { since: 0, way: 0, got: null },
    at = (t: number) => lying(d, t, rules);
  assert.deepEqual(
    [
      at(0.1),
      at(rules.lasts + 0.1),
      at(rules.lasts + rules.down + 0.1),
      at(rules.lasts + rules.down + rules.rises + 0.1),
    ],
    ["flies", "down", "rises", null],
  );
  assert.ok(rules.down + rules.rises > 1.2);
  assert.equal(lying({ ...d, got: 0.3 }, 9, rules), "holds");
});

/** A rider on a horse that turns and brakes like one, beside somebody on a ride. */
const ride = (
  speed: (t: number, r: Riding) => number,
  seconds: number,
  taken = false,
): { seen: string[]; close: number; stood: number } => {
  const me = { x: 0, y: 0 },
    p = { x: -25, y: 3 },
    seen: string[] = [],
    g = gait();
  let r = rider(0),
    close = 99,
    face = 0,
    stood = Infinity;
  for (let t = 0; t < seconds; t += DT) {
    const v = speed(t, r);
    me.x += v * DT;
    r = tasks(r, {
      t,
      fast: v > law.numbers.brisk,
      speed: v,
      gallops: law.numbers.gallops,
      along: p.x - me.x,
      off: p.y - me.y,
      stops: (g.v * g.v) / (2 * REINED),
      taken,
      me,
      way: 0,
    });
    if (seen[seen.length - 1] !== r.does) seen.push(r.does);
    const { way, pace } = rein(r, p, me, 0, v, law.numbers);
    face = canters(g, face, way, pace, DT);
    p.x += Math.cos(face) * g.v * DT;
    p.y += Math.sin(face) * g.v * DT;
    if (r.there && !g.v && Math.abs(Math.cos(face)) < 0.2) stood = Math.min(stood, Math.abs(p.y));
    close = Math.min(close, Math.hypot(p.x - me.x, p.y - me.y));
  }
  return { seen, close, stood };
};
test("a rider comes beside him, gets ahead and stands across the street", () => {
  const { seen, stood } = ride((_, r) => (r.does === "blocks" ? 2.5 : 8), 18);
  assert.deepEqual(seen.slice(0, 4), ["follows", "beside", "passes", "blocks"]);
  assert.ok(stood < 2.5, `${stood}`);
});
test("he stands far enough away to be seen and braked for", () => {
  for (const v of [3, 8, 12]) assert.ok(before(v) > v * 1.2 + (v * v) / (2 * 4), `${v}`);
});
test("whoever drives on at the horse has a free street and does not hit it", () => {
  for (const v of [4, 6, 8, 10, 12]) {
    const { seen, close } = ride(() => v, 30);
    assert.ok(seen.includes("blocks"), `${v} ${seen.join(" ")}`);
    assert.ok(close > 1.7, `${v} ${close.toFixed(2)} ${seen.join(" ")}`);
  }
});
test("one at a time gets before him, and nobody whose horse is too slow", () => {
  assert.ok(!ride(() => 8, 14, true).seen.includes("passes"));
  assert.ok(!ride(() => 14.5, 14).seen.includes("passes"));
});
test("at a walk they come for him instead", () =>
  assert.equal(
    tasks(
      { ...rider(0), does: "beside" },
      {
        t: 5,
        fast: false,
        speed: 1,
        gallops: 15,
        along: 0,
        off: 3,
        stops: 0,
        taken: false,
        me: { x: 0, y: 0 },
        way: 0,
      },
    ).does,
    "follows",
  ));
