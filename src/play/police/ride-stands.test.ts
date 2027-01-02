import assert from "node:assert/strict";
import { test } from "node:test";
import kinds from "../../life/traffic/traffic.json" with { type: "json" };
import { changes, fits, KINDS, type Stand, waiting } from "./ride-stands.ts";
import { rides } from "./vehicle-theft.ts";

const street: Stand[] = Array.from({ length: 200 }, (_, k) => ({
    kind: KINDS[k % KINDS.length],
    x: (k % 20) * 9 - 90,
    y: Math.floor(k / 20) * 9 - 45,
    face: k,
    seed: k * 37,
  })),
  me = { x: 0, y: 0 },
  summer = { dream: false, snow: 0 },
  dreamt = { dream: true, snow: 0 };
test("the same bikes stand at the same stands, not at every one, and never more than the limit", () => {
  const all = waiting(street, me, summer);
  assert.deepEqual(waiting(street, me, summer), all);
  assert.ok(all.length > 3 && all.length <= rides.stands.most);
  assert.ok(waiting(street.slice(0, 12), me, summer).length < 12);
  for (const b of all.filter((q) => q.model !== rides.stands.motors.model))
    assert.ok(b.model in kinds.bikes.kinds && b.model in rides.takes && b.paint in kinds.bikes.paints, b.model);
});
test("a motorcycle stands beside a few stands that have no bike, clear of the stand, and none in Solarpunk", () => {
  const many: Stand[] = Array.from({ length: 9000 }, (_, k) => ({
      kind: KINDS[k % KINDS.length],
      x: 0.01 * (k % 30),
      y: 0.01 * Math.floor(k / 30),
      face: k,
      seed: k * 37,
    })),
    { model, paints, at } = rides.stands.motors,
    one = (s: Stand, now: typeof summer) => waiting([s], me, now)[0],
    motors = many.flatMap((s) => {
      const w = one(s, summer);
      return w?.model === model ? [{ s, w }] : [];
    });
  assert.ok(motors.length > 20 && motors.length < many.length * 0.02, `${motors.length}`);
  assert.ok(many.every((s) => one(s, { dream: false, snow: 0.04 })?.model !== model));
  assert.ok(model in rides.takes);
  for (const { s, w } of motors) {
    assert.ok(s.kind in at && w.paint in paints);
    assert.ok(Math.hypot(w.x - s.x, w.y - s.y) > 0.6);
  }
  assert.ok(many.every((s) => one(s, dreamt)?.model !== model));
});
test("in Solarpunk they are all alike, because they belong to everybody", () => {
  const all = waiting(
    street.filter((s) => s.kind !== "cargo"),
    me,
    dreamt,
  );
  assert.ok(all.length > 3);
  for (const b of all) assert.deepEqual([b.model, b.paint], [rides.stands.shared.model, rides.stands.shared.paint]);
});
test("a bike he took does not come back, and those far behind him are cleared away", () => {
  const all = waiting(street, me, summer),
    first = changes(new Map(), all, new Set([all[0].key]));
  assert.equal(first.put.length, all.length - 1);
  const stand = new Map(first.put.map((b) => [b.key, b]));
  assert.deepEqual(changes(stand, all, new Set([all[0].key])), { put: [], away: [] });
  assert.equal(changes(stand, waiting(street, { x: 900, y: 0 }, summer), new Set()).away.length, stand.size);
});
test("in a comb only the front wheel stands between two bars, whichever way the bike came", () => {
  const combs: Stand[] = Array.from({ length: 60 }, (_, k) => ({
      kind: "comb",
      x: k * 2 - 60,
      y: 0,
      face: 0.7,
      seed: k * 37,
    })),
    all = waiting(combs, me, summer),
    bars = [0.1, 0.3, 0.5, 0.7, 0.9];
  assert.ok(all.length > 3);
  for (const b of all) {
    const [x, y] = b.key.split(" ").map(Number),
      out = (b.x - x) * Math.cos(0.7) + (b.y - y) * Math.sin(0.7),
      side = Math.abs((b.y - y) * Math.cos(0.7) - (b.x - x) * Math.sin(0.7)),
      ahead = out * Math.cos(b.face - 0.7);
    assert.ok(ahead < -0.5, "the frame stays out of the bars");
    assert.ok(
      bars.every((q) => Math.abs(q - side) > 0.08),
      `${side}`,
    );
  }
});
test("no bike stands through a fence or with a wheel in a house", () => {
  const bike = { x: 0, y: 0, face: 0 },
    open = () => true,
    fence = (at: number) => (x: number, _: number, room: number) => (Math.abs(x - at) < room ? [{ fence: true }] : []);
  assert.deepEqual(
    [
      fits(bike, open, () => []),
      fits(bike, open, fence(0.8)),
      fits(bike, open, fence(1.5)),
      fits(
        bike,
        (x) => x < 0.6,
        () => [],
      ),
      fits(bike, open, () => [{}]),
    ],
    [true, false, true, false, true],
  );
});
