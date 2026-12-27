import assert from "node:assert/strict";
import { test } from "node:test";
import { apart } from "./blueprint.ts";
import { counters, serves } from "./court.ts";
import { guests } from "./guests.ts";
import { whole } from "./mall.ts";
import { passed, placed } from "./passage.ts";
import { on, type Plan, type Point, type Room, rules, type Segment, type Story } from "./plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  up = await fetch(`${CITY}/frame`).then(
    (r) => r.ok,
    () => false,
  ),
  skip = up ? false : "the data server is away";
const ask = async (): Promise<Plan> => (await fetch(`${CITY}/indoor`)).json() as Promise<Plan>;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const BODY = 0.42,
  STEP = 0.2;
/** Whether he gets from one place of a floor to another without leaving it. */
const walks = (plan: Plan, level: number, from: Point, to: Point): boolean => {
  const { edges, ground, ramp, story } = rules(plan),
    z = story(level).floor,
    walls: Segment[] = [];
  for (let k = 0; k < edges.length; k += 8)
    if (edges[k + 6] < z + 1.7 && edges[k + 6] + edges[k + 5] > z + 0.3)
      walls.push([edges[k], edges[k + 1], edges[k + 2], edges[k + 3]]);
  const free = (i: number, j: number): boolean => {
    const x = i * STEP,
      y = j * STEP;
    return (
      Math.hypot(x - from[0], y - from[1]) < 70 &&
      ground(x, y, z) !== null &&
      walls.every((w) => near(w, x, y) > BODY) &&
      !ramp(x, y, z)
    );
  };
  const first = from.map((v) => Math.round(v / STEP)),
    seen = new Set([first.join()]),
    todo = [first];
  for (const [i, j] of todo) {
    if (Math.hypot(i * STEP - to[0], j * STEP - to[1]) < 0.3) return true;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const key = `${i + a},${j + b}`;
      if (!seen.has(key) && free(i + a, j + b)) {
        seen.add(key);
        todo.push([i + a, j + b]);
      }
    }
  }
  return false;
};
test("from the food court he walks past A&W to the escalators, up to the door of the bridge, and down to the glass before the headquarters", {
  skip,
}, async () => {
  const plan = whole(await ask()),
    hall: Point = [516, 414],
    bridge = plan.doors.find((d) => d.to === "Mackenzie King Bridge");
  assert.ok(bridge);
  assert.ok(walks(plan, 1, hall, placed([9.2, 5])), "to the way up");
  assert.ok(walks(plan, 1, hall, placed([0.1, 2])), "to the way down");
  assert.ok(
    walks(plan, 2, placed([0.1, 5]), [
      bridge.at[0] - bridge.out[0] * (bridge.run + 0.6),
      bridge.at[1] - bridge.out[1] * (bridge.run + 0.6),
    ]),
    "from the top to the bridge",
  );
  assert.ok(walks(plan, 0, placed([9.2, 2]), placed([33.8, -8.8])), "through the passage");
  assert.ok(!walks(plan, 0, placed([33.8, -8.8]), placed([37, -10.8])), "nobody walks in to the guard");
});
test("nobody hits his head on an escalator, old or new", { skip }, async () => {
  const plan = whole(await ask());
  for (const r of plan.ramps) {
    const [a, b] = r.levels.map((l) => plan.stories.find((s) => s.level === l) as Story);
    for (let u = 0.02; u < 1; u += 0.02) {
      const x = r.low[0] + (r.high[0] - r.low[0]) * u,
        y = r.low[1] + (r.high[1] - r.low[1]) * u,
        z = a.floor + (b.floor - a.floor) * u;
      assert.ok(
        !on(a.over, x, y) || a.ceiling - z > 1.95,
        `at ${x.toFixed(1)}, ${y.toFixed(1)}: ${(a.ceiling - z).toFixed(2)} m under the ceiling`,
      );
      if (z < b.floor - 0.4)
        assert.ok(
          !on(b.plates, x, y) || b.floor - z > 1.95,
          `at ${x.toFixed(1)}, ${y.toFixed(1)}: ${(b.floor - z).toFixed(2)} m under the floor`,
        );
    }
  }
});
test("A&W has a counter with people behind it, and does not lie in the passage", { skip }, async () => {
  const plan = whole(await ask()),
    s = plan.stories.find((q) => q.level === 1) as Story,
    r = s.rooms.find((q) => q.name === "A&W") as Room;
  assert.ok(serves(r) && r.area > 60);
  const puts = counters(r, s.floor, ([ax, ay, bx, by]) => {
    const l = Math.hypot(bx - ax, by - ay),
      n: Point = [-(by - ay) / l, (bx - ax) / l];
    return on(r.floor, (ax + bx) / 2 + n[0], (ay + by) / 2 + n[1]) ? n : [-n[0], -n[1]];
  });
  assert.ok(puts.filter((p) => p.id.startsWith("counter_")).length >= 2);
  assert.ok(guests({ ...s, rooms: [r] }, puts, plan).some((g) => g.always));
  for (const p of [
    [0, 12],
    [2, 20],
    [3.5, 28],
  ])
    assert.ok(!s.rooms.some((q) => on(q.floor, ...placed(p))) && on(s.plates, ...placed(p)), String(p));
});
test("everywhere in the passage under the bridge he is still in the house", { skip }, async () => {
  const plan = whole(await ask()),
    before = await ask();
  assert.ok(apart(before.outline, ...placed([30, -7.6])) > 5);
  for (const p of [
    [8, 2],
    [12, 1],
    [15, 0],
    [20, -2.5],
    [30, -7.6],
    [33.8, -9.3],
  ])
    assert.equal(apart(plan.outline, ...placed(p)), 0, String(p));
});
test("one guard stands behind the glass, and nobody else in that hall", { skip }, async () => {
  const plan = whole(await ask()),
    s = plan.stories.find((q) => q.level === 0) as Story,
    r = s.rooms.find((q) => q.name.startsWith("National")) as Room,
    all = guests(s, r.puts ?? [], plan).filter((g) => on(r.floor, g.x, g.y));
  assert.deepEqual(
    all.filter((g) => g.act !== "sit").map((g) => g.always),
    [true],
  );
});
test("a plan without that shop stays as it is", () => {
  const plan: Plan = {
    name: "Mall",
    half: 1.1,
    outline: [],
    doors: [],
    ramps: [],
    stories: [],
    look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  };
  assert.equal(passed(plan), plan);
});
