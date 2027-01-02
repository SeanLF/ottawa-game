import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAt, clearOf, farFromWalls, wallsNear } from "../../../base/core/body-collision.ts";
import { nearestIn, type Outlined, type Stood } from "../../../base/core/outline-collision.ts";
import { offStands, type Room } from "../../../play/player/wall-clearance.ts";
import { apart, doorsOf, gateOf, heightOf, monthsOf, partsOf, placed, planOf, staged, useIn } from "./blueprint.ts";
import { lanes } from "./doorway-lanes.ts";
import { type Kit, laidOf, onWall, type Stuff, seatsIn, vacant } from "./fittings.ts";
import { hallStands } from "./furniture-collision.ts";
import { Mason } from "./geometry-builder.ts";
import { HALLS } from "./halls.ts";
import { type Point, rules, type Segment } from "./plan.ts";
import { customerAt } from "./stalls.ts";
import { risesTo } from "./vault.ts";
import { fitted, raise } from "./wall-geometry.ts";

const STEP = 0.4,
  BODY = 0.3,
  MOST = 180_000,
  STUFFS: Stuff[] = [
    "stone",
    "vault",
    "trim",
    "marble",
    "carpet",
    "wood",
    "metal",
    "cloth",
    "moss",
    "ruby",
    "paint",
    "glow",
    "glass",
    "frost",
  ];
const SPARE = 1,
  SLIM = 0.2,
  STEPS = 300,
  PACE = 0.04,
  WAYS = 16,
  STAFFED = /^(shop_|kiosk$|ring_desk$)/,
  slotOf = (x: number, y: number): string => `${Math.floor(x)},${Math.floor(y)}`;
const entry = (outline: Outlined): Stood => ({
  x: outline.x,
  y: outline.y,
  z: outline.base,
  r: outline.reach,
  slides: true,
  outline,
});
const gridOf = (all: readonly Outlined[]): Map<string, Outlined[]> => {
  const grid = new Map<string, Outlined[]>();
  for (const one of all)
    for (let x = Math.floor(one.x - one.reach - SPARE); x <= one.x + one.reach + SPARE; x += 1)
      for (let y = Math.floor(one.y - one.reach - SPARE); y <= one.y + one.reach + SPARE; y += 1) {
        const slot = slotOf(x, y);
        grid.set(slot, [...(grid.get(slot) ?? []), one]);
      }
  return grid;
};
const off = ([ax, ay, bx, by]: Segment, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * u - x, ay + dy * u - y);
};

for (const h of HALLS.flatMap((one) =>
  one.cities.flatMap((style) =>
    monthsOf(one).map((month) => {
      const h = staged(one, style, month);
      return { ...h, name: [h.name, style, useIn(one, month)].filter(Boolean).join(", ") };
    }),
  ),
)) {
  const things = laidOf(h),
    plan = planOf(h),
    { page, turn } = placed(h),
    place = { page, turn, foot: (level: number): number => h.street + heightOf(h, level) },
    outlines = hallStands(h, things, place).flatMap(({ outline }) => outline ?? []),
    grid = gridOf(outlines),
    near = new Map([...grid].map(([slot, all]) => [slot, all.map(entry)])),
    clearAt = (at: Point, z: number): number => {
      const [x, y] = page(at);
      return Math.min(
        SPARE,
        ...(grid.get(slotOf(x, y)) ?? [])
          .filter(({ base }) => Math.abs(base - z) < 1)
          .map((one) => nearestIn(one, x, y).far),
      );
    };
  const open = hallStands(
      { ...h, plants: [] },
      things.filter(({ kind }) => !STAFFED.test(kind)),
      place,
    ).flatMap(({ outline }) => outline ?? []),
    unstaffed = (at: Point, level: number): boolean =>
      open.every((one) => Math.abs(one.base - place.foot(level)) > 1 || nearestIn(one, ...page(at)).far > 0);
  const walk = rules(plan),
    gates = (h.lift?.stops ?? []).map((s, k) => {
      const [ax, ay, bx, by] = gateOf(h.lift as NonNullable<typeof h.lift>, k as 0 | 1),
        line = [...page([ax, ay]), ...page([bx, by])],
        z = h.street + heightOf(h, s.level),
        at: number[] = [];
      for (let e = 0; e < walk.edges.length; e += 8)
        if (line.every((v, n) => Math.abs(walk.edges[e + n] - v) < 0.01) && Math.abs(walk.edges[e + 6] - z) < 0.01)
          at.push(e);
      return at;
    }),
    door = lanes(plan);
  const reached = (() => {
    for (const e of gates.flat()) walk.edges[e + 5] = 0;
    const first: [number, number, number] = [0, h.door.thick + 1, h.street + heightOf(h, h.door.level)],
      seen = new Map<string, [number, number, number]>(),
      open = [first],
      key = (x: number, y: number, z: number) =>
        `${Math.round(x / STEP)},${Math.round(y / STEP)},${walk.near(z).level}`;
    while (open.length) {
      const [x, y, z] = open.pop() as [number, number, number];
      for (const [dx, dy] of [
        [STEP, 0],
        [-STEP, 0],
        [0, STEP],
        [0, -STEP],
      ]) {
        const a = x + dx,
          b = y + dy,
          [px, py] = page([a, b]),
          floor = walk.ground(px, py, z);
        if (floor === null || Math.abs(floor - z) > 0.4) continue;
        if (seen.has(key(a, b, floor)) || clearAt([a, b], floor) < SLIM) continue;
        const { edges } = walk;
        let held = false;
        for (let k = 0; k < edges.length && !held; k += 8)
          held =
            floor + 1 > edges[k + 6] &&
            floor + 0.5 < edges[k + 6] + edges[k + 5] &&
            off([edges[k], edges[k + 1], edges[k + 2], edges[k + 3]], px, py) < BODY;
        if (held) continue;
        seen.set(key(a, b, floor), [a, b, floor]);
        open.push([a, b, floor]);
        const [from, to] = h.lift?.stops ?? [];
        if (
          from &&
          to &&
          Math.hypot(a - from.at[0], b - from.at[1]) < STEP &&
          Math.abs(floor - h.street - heightOf(h, from.level)) < 0.1
        )
          open.push([a - from.at[0] + to.at[0], b - from.at[1] + to.at[1], h.street + heightOf(h, to.level)]);
      }
    }
    return [...seen.values()];
  })();

  test(`${h.name}: he comes from the front door into every room`, () => {
    for (const r of h.rooms) {
      const [x0, y0, x1, y1] = r.box,
        z = h.street + heightOf(h, r.level);
      assert.ok(
        reached.filter(([x, y, f]) => x > x0 && x < x1 && y > y0 && y < y1 && Math.abs(f - z) < 0.1).length >
          Math.min(20, (x1 - x0) * (y1 - y0) * 1.5),
        `no way into ${r.name}`,
      );
    }
  });
  test(`${h.name}: where he comes to from the map there is a floor under him and nothing round him`, () => {
    for (const r of [
      ...h.rooms.flatMap(({ name, level, stand }) => (stand ? [{ name, level, at: stand.at }] : [])),
      ...h.stalls.flatMap((s) => (s.also.length ? [{ name: s.en, level: s.level, at: customerAt(s) }] : [])),
    ]) {
      const [x, y] = r.at,
        z = h.street + heightOf(h, r.level);
      assert.ok(
        reached.some(([a, b, f]) => Math.hypot(a - x, b - y) < STEP && Math.abs(f - z) < 0.1),
        `he cannot walk on from ${r.name}`,
      );
      assert.ok(clearAt([x, y], z) > BODY, `something stands in his way in ${r.name}`);
      assert.ok(
        plan.stories.find((s) => s.level === r.level)?.walls.every((w) => off(w, ...page([x, y])) > BODY),
        `${r.name}: he comes to in a wall`,
      );
    }
  });
  test(`${h.name}: he gets up from every seat and walks out of the row`, () => {
    const room: Room = {
        edges: walk.edges,
        ground: walk.ground,
        posts: (x, y, z) => (near.get(slotOf(x, y)) ?? []).filter((p) => Math.abs(p.z - z) < 1),
      },
      went = (at: Point, z: number, way: number): Point | null => {
        let [x, y] = at;
        for (let k = 0; k < STEPS; k += 1) {
          const [a, b] = [x, y];
          [x, y] = clearOf([walk], x + Math.cos(way) * PACE, y + Math.sin(way) * PACE, bodyAt(z, 0, 1.7), 0.42);
          [x, y] = offStands(room, [x, y], { x, y }, { floor: z, up: 0, high: 1.7 });
          if (walk.ground(x, y, z) !== z) return null;
          if (roomy(x, y, z)) return [x, y];
          if (Math.hypot(x - a, y - b) < PACE / 20) return null;
        }
        return null;
      },
      roomy = (x: number, y: number, z: number): boolean =>
        (grid.get(slotOf(x, y)) ?? []).every((one) => Math.abs(one.base - z) > 1 || nearestIn(one, x, y).far > BODY);
    for (const s of seatsIn(things)) {
      const z = place.foot(s.level),
        at = page(s.at);
      assert.ok(
        Array.from({ length: WAYS }, (_, k) => (k * 2 * Math.PI) / WAYS).some((way) => went(at, z, way)),
        `he cannot leave the seat at ${s.at}`,
      );
    }
  });
  test(`${h.name}: the walls hold him, there is no way out beside the door`, () => {
    for (const [x, y] of reached)
      assert.ok(apart(plan.outline, ...page([x, y])) === 0, `he stands outside at ${x.toFixed(1)}, ${y.toFixed(1)}`);
  });
  test(`${h.name}: the street door leads in and out, over the ground before it`, () => {
    const d = plan.doors[0],
      [x, y] = page([0, 0.2 - (d.porch?.deep ?? 0.4)]),
      lane = door.lane(x, y, d.porch?.foot ?? d.street);
    assert.ok(lane, "no way under the porch");
    assert.ok(Math.abs(lane.floor(x, y) - (d.porch?.foot ?? d.street)) < 0.1);
    assert.equal(door.within(x, y, d.porch?.foot ?? d.street), null);
    assert.equal(door.within(...page([0, 0.4]), d.street), d.level);
    assert.equal(walk.ground(...page([0, h.door.thick + 0.5]), d.street), d.street + heightOf(h, d.level));
  });
  if (h.gates.length)
    test(`${h.name}: every other door leads in and out as well, from the street before it into the hall`, () => {
      const doors = doorsOf(h);
      for (const [k, d] of plan.doors.entries()) {
        if (!k) continue;
        const {
            at: [x, y],
            turn,
            foot,
            to,
          } = doors[k],
          a = (turn * Math.PI) / 180,
          on = (far: number): Point => page([x + Math.cos(a) * far, y + Math.sin(a) * far]),
          lane = door.lane(...on(-0.2), h.street + foot);
        assert.ok(lane && Math.abs(lane.floor(...on(-0.2)) - h.street - foot) < 0.1, `no way through ${to}`);
        assert.equal(door.within(...on(-0.4), h.street + foot), null, to);
        assert.equal(door.within(...on(0.4), d.street), d.level, to);
        const [ix, iy] = [x + Math.cos(a) * (h.door.thick + 0.6), y + Math.sin(a) * (h.door.thick + 0.6)];
        assert.ok(
          reached.some(([p, q]) => Math.hypot(p - ix, q - iy) < STEP),
          `nobody comes to the door to ${to}`,
        );
      }
    });
  test(`${h.name}: everybody and every seat is on a floor and in no wall`, () => {
    const seats = seatsIn(things),
      spots = [
        ...seats.map((s) => ({ ...s, own: true })),
        ...h.people.filter((p) => p.up === 0).map((p) => ({ ...p, own: false })),
        ...h.plants.map((p) => ({ ...p, own: false })),
      ].map((p) => ({ level: p.level, at: p.at as Point, own: p.own }));
    for (const { level, at, own } of spots) {
      const [x, y] = page(at),
        z = h.street + heightOf(h, level);
      assert.equal(walk.ground(x, y, z), z, `nothing under ${at}`);
      assert.ok(
        plan.stories.find((s) => s.level === level)?.walls.every((w) => off(w, x, y) > (own ? 0.1 : 0.2)),
        `${at} is in a wall`,
      );
    }
    for (const p of h.people) if (p.act !== "sit") assert.ok(unstaffed(p.at, p.level), `${p.at} stands in something`);
  });
  for (const t of things.filter(onWall))
    test(`${h.name}: the ${t.kind} at ${t.at} lies flat on a wall that stops him`, () => {
      const z = h.street + heightOf(h, t.level);
      for (let left = -t.wide / 2; left <= t.wide / 2; left += 0.1) {
        const [x, y] = page([t.at[0] - Math.sin(t.turn) * left, t.at[1] + Math.cos(t.turn) * left]);
        assert.ok(farFromWalls(wallsNear([walk], x, y, bodyAt(z, 0, 1.7)), x, y) < 0.1, `no wall at ${left}`);
      }
    });
  if (h.lift)
    test(`${h.name}: the doors of the elevator are walls of their own, and both cars are alike`, () => {
      assert.deepEqual(
        gates.map((g) => g.length),
        [1, 1],
      );
      const cars =
        h.lift?.stops.map((s) =>
          h.rooms.find((r) => r.level === s.level && r.box[0] === s.at[0] - (h.lift?.half ?? 0)),
        ) ?? [];
      for (const [k, car] of cars.entries())
        assert.ok(
          car && Math.abs((car.box[1] + car.box[3]) / 2 - (h.lift?.stops[k].at[1] ?? 0)) < 1e-6,
          `no car on ${k}`,
        );
      const [a, b] = cars.map((car) => ({
        ...car,
        id: "",
        level: 0,
        box: [(car?.box[2] ?? 0) - (car?.box[0] ?? 0), (car?.box[3] ?? 0) - (car?.box[1] ?? 0)].map((v) =>
          v.toFixed(3),
        ),
      }));
      assert.deepEqual(a, b);
    });
  test(`${h.name}: nobody sits down where somebody sits`, () => {
    const all = [...vacant(seatsIn(things), h.people), ...h.people];
    for (const [k, p] of all.entries())
      for (const q of all.slice(k + 1))
        assert.ok(p.level !== q.level || Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) > 0.35, `two at ${p.at}`);
  });
  if (h.dock)
    test(`${h.name}: who has to answer stands on the floor, can walk away, and looks at the judge`, () => {
      const {
          at: [x, y],
          level,
          turn,
        } = h.dock as NonNullable<typeof h.dock>,
        z = h.street + heightOf(h, level);
      assert.equal(walk.ground(...page([x, y]), z), z);
      assert.ok(
        reached.some(([a, b]) => Math.hypot(a - x, b - y) < STEP),
        "nobody comes out of there",
      );
      const judge = [...h.people.filter((p) => p.up > 0 || p.body), ...h.things.filter((t) => t.kind === "face")][0];
      assert.ok(judge, "nobody judges");
      const way = (Math.atan2(judge.at[1] - y, judge.at[0] - x) * 180) / Math.PI;
      assert.ok(Math.abs(way - turn) < 5, `he looks ${turn}, the judge is at ${way.toFixed(0)}`);
    });
  const round = things.filter((t) => t.kind === "revolving");
  if (round.length)
    test(`${h.name}: a door that turns fills a doorway, so nobody squeezes past it`, () => {
      for (const t of round) {
        const [x, y] = t.at,
          w = h.ways.find(({ box: [x0, y0, x1, y1] }) => x > x0 && x < x1 && y > y0 && y < y1);
        assert.ok(w, `it stands free at ${t.at}`);
        const [x0, y0, x1, y1] = w.box,
          wide = Math.abs(Math.sin(t.turn)) > 0.5 ? x1 - x0 : y1 - y0,
          spare = wide / 2 - t.wide / 2;
        assert.ok(spare > 0 && spare < 0.12, `${spare}`);
        assert.ok(w.high > 2.85, `${w.high}`);
      }
    });
  if (round.length)
    test(`${h.name}: a door that turns stands in the front of the house, and none stands in a room`, () => {
      for (const t of round)
        assert.ok(
          doorsOf(h).some((d) => {
            const a = (d.turn * Math.PI) / 180,
              r = t.wide / 2;
            return Math.hypot(t.at[0] - d.at[0] - Math.cos(a) * r, t.at[1] - d.at[1] - Math.sin(a) * r) < 0.05;
          }),
          `the one at ${t.at} does not touch the street`,
        );
    });
  test(`${h.name}: it is light enough to draw`, () => {
    for (const part of partsOf(h)) {
      const kit = Object.fromEntries(STUFFS.map((k) => [k, new Mason()])) as Kit;
      for (const _ of raise(kit, part)) void _;
      for (const _ of fitted(
        kit,
        part,
        things.filter((t) => part.levels.some((l) => l.level === t.level)),
      ))
        void _;
      const all = Object.values(kit).reduce((n, m) => n + m.index.length / 3, 0);
      assert.ok(all < MOST, `${all} triangles on ${part.levels.map((l) => l.level)}`);
      for (const [k, m] of Object.entries(kit)) assert.ok(m.at.every(Number.isFinite), `${k} has a broken corner`);
    }
  });
  test(`${h.name}: it says where its facts are from, and what is a guess`, () => {
    assert.ok(h.facts.length > 0);
    for (const g of h.guesses) assert.match(g, /^guess: /);
  });
}
test("a vault over a window grows out of the wall and meets the great one without a step", () => {
  const v = { radius: 6.7, spring: 14.5, bays: [{ at: 0, radius: 5.4 }] };
  assert.equal(risesTo(v, 5.4, 6.7), 14.5);
  assert.ok(Math.abs(risesTo(v, 0, 8) - 19.9) < 1e-9);
  assert.ok(Math.abs(risesTo(v, 0, 0) - 21.2) < 1e-9);
  for (let out = 0; out < 6.6; out += 0.01) assert.ok(Math.abs(risesTo(v, 1, out) - risesTo(v, 1, out + 0.01)) < 0.09);
});
test("a place in the house is the same place in the city and back", () => {
  const { page, own } = placed({ at: [206, 454], facing: -25.5 }),
    [x, y] = own(...page([3, 40]));
  assert.ok(Math.hypot(x - 3, y - 40) < 1e-9);
  const [a, b] = page([0, 10]);
  assert.ok(a > 206 && b < 454, "into the house is east and a little south");
});
test("far from a house is far, inside it is nothing", () => {
  const ring: Point[][] = [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
  ];
  assert.equal(apart(ring, 5, 5), 0);
  assert.equal(apart(ring, 13, 14), 5);
});
