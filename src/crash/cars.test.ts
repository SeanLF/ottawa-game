import assert from "node:assert/strict";
import { test } from "node:test";
import type { Skid } from "../physics/skids.ts";
import { bodyOf, crashing, type Other, type Site, type Slides, spotOf } from "./cars.ts";
import { homeward } from "./line.ts";

const SIZE = { front: 2.3, rear: -2.3, wide: 1.85 },
  box = (x: number, y: number, face = 0, v = 0): Other & { kilos: number } => ({
    x,
    y,
    z: 0,
    dx: Math.cos(face),
    dy: Math.sin(face),
    v,
    kilos: 1600,
    ...SIZE,
  });
const city = (
  all: (Other & { kilos: number })[],
  people: { x: number; y: number; z: number }[] = [],
  stuck: object[] = [],
) => {
  const told: {
    skids: [object, Skid, Parameters<Site["world"]["skids"]>[2]][];
    kicks: number[];
    rests: number;
    met: number;
    sinks: number[][];
    drowns: number;
    out: object[];
  } = { skids: [], kicks: [], rests: 0, met: 0, sinks: [], drowns: 0, out: [] };
  let t = 0;
  const slides = (one: object): Slides | null => {
    const o = all.find((c) => c === one);
    return !o || stuck.includes(o)
      ? null
      : {
          model: "sedan",
          heavy: o.kilos,
          ...SIZE,
          x: o.x,
          y: o.y,
          z: 0,
          face: Math.atan2(o.dy, o.dx),
          vx: o.dx * o.v,
          vy: o.dy * o.v,
          begins: () => {},
          moves: (x, y) => {
            Object.assign(o, { x, y });
          },
          rests: () => {
            told.rests += 1;
          },
          sinks: (at, turn) => {
            told.sinks.push([...at, ...turn]);
          },
          drowns: () => {
            told.drowns += 1;
          },
        };
  };
  const cars = crashing({
    slides,
    others: () => all,
    heavy: (o) => (o as (typeof all)[number]).kilos,
    speed: (o) => ({ vx: o.dx * o.v, vy: o.dy * o.v }),
    world: {
      skids: (...a) => told.skids.push(a) - 1,
      kicks: (slot) => {
        told.kicks.push(slot);
      },
    },
    people: () => people,
    free: () => true,
    met: () => {
      told.met += 1;
    },
    now: () => t,
    wet: (x) => (x > 20 ? -2 : null),
    leaves: (one) => {
      told.out.push(one);
    },
  });
  return {
    cars,
    told,
    later: (s: number): void => {
      t += s;
    },
  };
};
const him = (vx: number, x = -4.7, y = 0) => bodyOf({ x, y, face: 0, vx, vy: 0, ...SIZE }, 1600);
test("a car he drives into is torn off its way, and he loses what it gets", () => {
  const other = box(0, 0),
    { cars, told, later } = city([other]),
    got = cars.met(other, him(14), { x: -2.3, y: 0 }, { x: -1, y: 0 })!;
  assert.ok(got.vx < -7 && got.vx > -9);
  assert.ok(Math.abs(told.skids[0][1].speed[0] + got.vx) < 1e-6);
  assert.ok(cars.has(other) && cars.fresh(other));
  later(0.3);
  assert.ok(!cars.fresh(other));
});
test("a mere touch, a bus and whoever nobody can move leave it to the old rule", () => {
  const other = box(0, 0),
    bus = box(0, 9),
    { cars, told } = city([other, bus], [], [bus]);
  assert.equal(cars.met(other, him(1), { x: -2.3, y: 0 }, { x: -1, y: 0 }), null);
  assert.equal(cars.met(bus, him(14), { x: -2.3, y: 9 }, { x: -1, y: 0 }), null);
  assert.equal(cars.met(other, { ...him(6), kilos: 95 }, { x: -2.3, y: 0 }, { x: -1, y: 0 }), null);
  assert.equal(told.skids.length, 0);
});
test("a sliding car passes the blow on to the next one, once, and gives itself back when it stands", () => {
  const first = box(0, 0),
    next = box(4.65, 0),
    { cars, told, later } = city([first, next]);
  cars.met(first, him(14), { x: -2.3, y: 0 }, { x: -1, y: 0 });
  cars.step();
  assert.equal(told.skids.length, 1);
  later(0.2);
  cars.step();
  cars.step();
  assert.equal(told.skids.length, 2);
  assert.ok(told.skids[1][1].speed[0] > 2 && told.kicks.length === 1 && told.met === 1);
  told.skids[0][2](true, Float32Array.of(3, 0, 0, 0, 0, 0, 1, 0, 0), 0);
  assert.ok(!cars.has(first) && told.rests === 1);
});
test("one crash is one blow, though the worker answers with an old speed for a picture or two", () => {
  const other = box(0, 0),
    { cars, told, later } = city([other]),
    hits = () => cars.met(other, him(14), { x: -2.3, y: 0 }, { x: -1, y: 0 });
  assert.ok(hits());
  told.skids[0][2](false, Float32Array.of(0, 0, 0, 0, 0, 0, 1, 0, 0), 0);
  assert.equal(hits(), null);
  later(0.3);
  assert.ok(hits());
  assert.equal(told.kicks.length, 1);
});
test("whoever stands in the way of a sliding car jumps clear, and nobody else moves", () => {
  const other = box(0, 0),
    near = { x: 4, y: 0.3, z: 0 },
    far = { x: 4, y: 6, z: 0 },
    above = { x: 4, y: 0, z: 6 },
    { cars } = city([other], [near, far, above]);
  cars.met(other, him(14), { x: -2.3, y: 0 }, { x: -1, y: 0 });
  cars.step();
  assert.ok(Math.abs(near.y) > 1.2 && far.y === 6 && above.y === 0);
});
test("the spot of a blow lies on the skin of the car", () => {
  assert.deepEqual(spotOf(box(0, 0), { x: 0, y: 1, at: 1 }), { x: 1, y: 0.925 });
  assert.deepEqual(spotOf(box(0, 0), { x: 1, y: 0, at: 9 }), { x: 2.3, y: 0 });
});
const east = (s: number) => ({ x: s, y: 0, dx: 1, dy: 0 }),
  wrapped = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
test("from wherever a crash leaves it a car drives back onto its line as a car can: never sideways, never tighter than its wheel", () => {
  for (let turn = -3.1; turn <= 3.1; turn += 0.31)
    for (const y of [-7, -3, 0, 2, 6]) {
      const home = homeward({ x: 0, y, face: turn }, east, 0, () => true),
        way = home?.way ?? [],
        end = way.at(-1);
      assert.ok(
        home &&
          end &&
          way.length > 2 &&
          Math.abs(end.y) < 0.2 &&
          Math.abs(wrapped(end.face)) < 0.1 &&
          Math.abs(home.s - end.x) < 0.3,
        `${turn} ${y}`,
      );
      for (let k = 1; k < way.length; k += 1) {
        const a = way[k - 1],
          b = way[k],
          mid = a.face + wrapped(b.face - a.face) / 2,
          dx = b.x - a.x,
          dy = b.y - a.y,
          long = Math.hypot(dx, dy);
        assert.ok(
          Math.abs(dy * Math.cos(mid) - dx * Math.sin(mid)) < 0.01 &&
            Math.sign(dx * Math.cos(mid) + dy * Math.sin(mid)) === b.way &&
            Math.abs(wrapped(b.face - a.face)) < long / 5,
          `${turn} ${y} ${k}`,
        );
      }
    }
});
test("with somebody before its nose it backs out, and shut in on all sides it stays", () => {
  const from = { x: 0, y: 1, face: 1.3 },
    home = homeward(from, east, 0, (p) => p.y < 2.2);
  assert.ok(home?.way.some((p) => p.way === -1) && home.way.every((p) => p.y < 2.6));
  assert.equal(
    homeward(from, east, 0, () => false),
    null,
  );
});
test("a car over the edge is drawn as it lies in the water, its driver gets out once, and it is gone when it has sunk", () => {
  const other = box(0, 0),
    { cars, told, later } = city([other]);
  cars.met(other, him(14), { x: -2.3, y: 0 }, { x: -1, y: 0 });
  const then = told.skids[0][2],
    lies = (x: number, z: number, tip: number, ends = false): void => {
      then(ends, Float32Array.from([0, x, z, 0, 0, 0, Math.sin(tip / 2), Math.cos(tip / 2), 5, 0, 0]), 1);
    };
  lies(10, 0, 0);
  assert.equal(told.sinks.length, 0);
  lies(20, -0.5, -0.4);
  assert.deepEqual([told.sinks.length, told.out.length], [1, 0], "it tips over the edge");
  lies(24, -2.2, -0.3);
  later(1);
  lies(24, -2.2, -0.3);
  assert.equal(told.out.length, 0);
  later(2);
  for (let k = 0; k < 3; k += 1) lies(24, -2.6, -0.3);
  assert.deepEqual([told.out.length, told.drowns], [1, 0]);
  lies(24, -5, -0.3, true);
  assert.deepEqual([told.rests, told.drowns, cars.has(other)], [0, 1, false]);
});
