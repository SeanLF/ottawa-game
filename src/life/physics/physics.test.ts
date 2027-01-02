import assert from "node:assert/strict";
import { test } from "node:test";
import * as R from "@dimforge/rapier3d-compat";
import { segmentPost, segmentSolid } from "../../base/core/solid-volume.ts";
import type { Engine } from "./collision-groups.ts";
import { SIDE, tileOf } from "./floor-colliders.ts";
import { type Lands, type Pose, physics, type Rolling, type Site } from "./index.ts";
import { LIMBS, type Sort } from "./ragdoll-pieces.ts";
import type { Start } from "./ragdolls.ts";
import { struckAt } from "./ragdolls.ts";
import { stage } from "./simulation-setup.ts";
import { rising } from "./standing-up.ts";
import { corners, formOf, type Hull } from "./vehicle-bodies.ts";
import { FLOATS, type Tells, type Told } from "./worker-messages.ts";

const E = ((R as unknown as { default?: Engine }).default ?? R) as Engine,
  DIPS = -0.06;
await E.init();
type Height = (x: number, z: number) => number;
const FLAT: Height = () => 0,
  CAR: Hull = { id: 1, form: "car", front: 2.3, rear: -2.3, wide: 1.85 },
  TRUCK: Hull = { id: 1, form: "flat", front: 3.6, rear: -3.6, wide: 2.4 };
const upright = (): Float32Array => {
  const c = new Float32Array(300);
  for (let b = 0; b < 25; b += 1) for (const k of [0, 5, 10]) c[b * 12 + k] = 1;
  return c;
};
const man = (x = 0, z = 0, turn = 0, more: Partial<Start> = {}, sort: Sort = "Male_Adult"): Start => ({
  sort,
  root: { x, y: 0, z, turn, size: 1 },
  cells: upright(),
  speed: [0, 0, 0],
  ...more,
});
interface Seen {
  x: number;
  y: number;
  z: number;
  nose: number;
  low: number;
  lies: number;
  high: number;
  rests: number | null;
  most: number;
}
const falls = (
  start: Start,
  {
    hull,
    speed = 0,
    brakes = 0,
    inside = -0.35,
    height = FLAT,
    walls = [],
  }: {
    hull?: Hull;
    inside?: number;
    speed?: number;
    brakes?: number;
    height?: Height;
    walls?: number[];
  } = {},
): Seen => {
  const s = stage(E),
    seen: Seen = { x: 0, y: 0, z: 0, nose: 0, low: Infinity, lies: 0, high: -Infinity, rests: null, most: 0 };
  const tells = (): void => {
    for (const [i, j] of [...s.floor.wants.values()]) s.tile(tileOf(i, j, height, walls));
  };
  let x = hull ? inside - hull.front : 0,
    v = speed;
  if (hull) s.hull(hull);
  for (let i = -1; i < 1; i += 1) for (let j = -1; j < 1; j += 1) s.tile(tileOf(i, j, height, walls));
  s.begin(0, start);
  const d = s.people.all.get(0)!;
  for (let n = 1; n <= 600 && seen.rests === null; n += 1) {
    v = Math.max(0, v - (n > 6 ? brakes / 60 : 0));
    x += v / 60;
    tells();
    s.step(1 / 60, hull ? [1, x, 0, 0, 0, v, 0] : []);
    for (const { at } of d.pieces) {
      seen.low = Math.min(seen.low, at.y - height(at.x, at.z));
      seen.high = Math.max(seen.high, at.y);
    }
    if (d.bodies.length) seen.most = Math.max(seen.most, d.bodies[0].linvel().x);
    if (d.state === "lies") seen.rests = n / 60;
  }
  const { at } = d.pieces[0];
  return {
    ...seen,
    lies: Math.min(...d.pieces.map((p) => p.at.y - height(p.at.x, p.at.z))),
    x: at.x,
    y: at.y,
    z: at.z,
    nose: hull ? x + hull.front : 0,
  };
};

test("whoever a car hits at 50 km/h rolls over its hood, lands ahead of it when it brakes and comes to rest on the street", () => {
  for (const turn of [0, 1.6, 3.1, 4.7]) {
    const seen = falls(man(0, 0, turn), { hull: CAR, speed: 13.9, brakes: 7 });
    assert.ok(seen.high > 1.9, `up over the hood: ${seen.high}`);
    assert.ok(seen.x > seen.nose - 0.5 && seen.x < 32, `at ${seen.x} and the car at ${seen.nose}`);
    assert.ok(seen.low > DIPS && seen.lies > 0.01, `never under the street: ${seen.low} ${seen.lies}`);
    assert.ok(seen.rests !== null && seen.rests < 6, `rests after ${seen.rests}`);
    assert.ok(seen.most < 13.9 * 1.35, `not much faster than the car: ${seen.most}`);
  }
});
test("a hit that is noticed late, with the nose of the car already in him, throws him no higher or faster than one that is noticed in time", () => {
  for (const hull of [CAR, TRUCK])
    for (const speed of [8, 12.5, 18]) {
      const hit = (inside: number): Seen[] =>
          [0, 1.6, 3.1].map((turn) => falls(man(0, 0, turn), { hull, speed, brakes: 7, inside })),
        most = (all: Seen[], of: "high" | "most" | "x"): number => Math.max(...all.map((s) => s[of])),
        clean = hit(-0.35);
      for (const inside of [0.1, 0.35, 0.6]) {
        const late = hit(inside),
          says = (["high", "most", "x"] as const)
            .map((of) => `${of} ${most(late, of).toFixed(1)} for ${most(clean, of).toFixed(1)}`)
            .join(", ");
        assert.ok(
          most(late, "high") < most(clean, "high") + 1 &&
            most(late, "most") < most(clean, "most") * 1.2 &&
            most(late, "x") < most(clean, "x") * 1.3 + 2,
          `${hull.form} at ${speed}, ${inside} in him: ${says}`,
        );
      }
    }
});
test("whoever stands half in a parked car when he falls is not shot out of it", () => {
  for (const inside of [0.2, 0.5, 1]) {
    const seen = falls(man(0, 0, 1), { hull: CAR, inside });
    assert.ok(Math.hypot(seen.x, seen.z) < 4 && seen.high < 2.4, `${seen.x} ${seen.z} ${seen.high}`);
  }
});
test("the flat front of a truck pushes him ahead of it and never lifts him", () => {
  const seen = falls(man(0, 0, 1), { hull: TRUCK, speed: 11, brakes: 7 });
  assert.ok(seen.high < 2.1 && seen.x > seen.nose - 0.3, `${seen.high} ${seen.x} ${seen.nose}`);
});
test("a car that only rolls against him pushes him over and not away", () => {
  const seen = falls(man(0, 0, 1), { hull: CAR, speed: 3, brakes: 5 });
  assert.ok(seen.x > 0.3 && seen.x < 4 && seen.high < 1.9, `${seen.x} ${seen.high}`);
});
test("nobody goes through a street that climbs, over a kerb or on stairs", () => {
  const streets: Height[] = [
    (x) => x * 0.12,
    (x) => (x > 1.2 ? 0.15 : 0),
    (x) => Math.max(0, Math.floor(x / 0.4)) * 0.16,
  ];
  for (const height of streets) {
    const seen = falls(man(0, 0.2, 2), { hull: CAR, speed: 12, brakes: 7, height });
    assert.ok(seen.low > -0.12, String(seen.low));
    assert.ok(seen.rests !== null);
  }
});
test("a wall stops him", () => {
  const seen = falls(man(0, 0, 0, { speed: [9, 1, 0] }), { walls: [3, -20, 3, 20] });
  assert.ok(seen.x < 3.05, String(seen.x));
});
test("a bicycle knocks him over and throws him less far than it goes itself", () => {
  const seen = falls(man(0, 0, 1.5, { blow: { way: [4.5, 0.4, 0], high: 0.85 } }));
  assert.ok(seen.x > 0.8 && seen.x < 5, String(seen.x));
  assert.ok(seen.y < 0.4 && seen.rests !== null);
});
test("an explosion throws him away from it and up", () => {
  const seen = falls(man(0, 0, 0, { burst: { from: [-2, 0, 0], push: 8 } }));
  assert.ok(seen.x > 2 && seen.high > 1.9 && seen.low > DIPS && seen.lies > 0.01, `${seen.x} ${seen.high} ${seen.low}`);
});
test("a blow is shared out so that the whole man takes all of it, and most where it met him", () => {
  const highs = LIMBS.map((l) => (l === "head" ? 1.6 : l.startsWith("calf") ? 0.45 : 1)),
    low = struckAt(highs, 0.45);
  assert.ok(low[LIMBS.indexOf("calf_l")] > 2 * low[LIMBS.indexOf("head")]);
});
test("the hood of a car is lower than its roof and a bus is one flat wall", () => {
  assert.equal(formOf("sedan"), "car");
  for (const model of ["bus", "schoolbus", "garbage-truck", "van"]) assert.equal(formOf(model), "flat");
  const xs = [...corners(TRUCK)[0]].filter((_, k) => k % 3 === 0);
  assert.ok(Math.abs(Math.max(...xs) - TRUCK.front) < 0.02 && Math.abs(Math.min(...xs) - TRUCK.rear) < 0.02);
});
test("getting up begins where he lies and ends in the pose that was asked for", () => {
  const lies = man(),
    s = stage(E),
    out = new Float32Array(FLOATS),
    root = { x: 0.4, y: 0, z: 0.1, turn: 0.3, size: 1 },
    to = upright(),
    got = new Float32Array(300);
  s.begin(0, lies);
  s.write(out);
  const up = rising("Male_Adult", out.subarray(8, 308), lies.root, to, root);
  up(1, got);
  assert.ok(got.every((n, k) => Math.abs(n - to[k]) < 0.02));
  up(0, got);
  const x = got[3] * Math.cos(0.3) + got[11] * Math.sin(0.3) + root.x;
  assert.ok(Math.abs(x) < 0.02, `his hips are still where he lay: ${x}`);
});

const near = () => {
  const s = stage(E),
    told: Told[] = [],
    it = {
      onmessage: null as ((e: MessageEvent<Tells>) => void) | null,
      terminate: (): void => undefined,
      told,
      late: null as (() => void) | null,
      postMessage: (m: Told): void => {
        told.push(m);
        if (m.do === "tile") s.tile(m.tile);
        if (m.do === "hull") s.hull(m.hull);
        if (m.do === "begin") s.begin(m.slot, m.start);
        if (m.do === "drop") s.drop(m.slot);
        if (m.do === "throw") s.throw(m.slot, m.thing);
        if (m.do === "tick") {
          s.step(m.dt, m.rides, m.posts);
          s.write(m.out);
          it.late = () => {
            it.onmessage?.({
              data: { did: "poses", out: m.out, ms: 0, wants: [...s.floor.wants.values()] },
            } as MessageEvent<Tells>);
          };
        }
      },
    };
  return it;
};
const city = (rides: Rolling[] = [], posts?: Site["posts"]) => {
  const worker = near(),
    p = physics({ height: () => 5, walls: () => [1, 2, 3, 4], rides: () => rides, posts, worker: () => worker });
  p.warm();
  worker.onmessage?.({ data: { did: "ready" } } as MessageEvent<Tells>);
  return {
    p,
    worker,
    frame: () => {
      p.step(1 / 60);
      worker.late?.();
      worker.late = null;
    },
  };
};
test("the page hears of him every frame, for the last time when he lies, and pays nothing after that", () => {
  const car: Rolling = {
      of: {},
      model: "sedan",
      x: 10,
      y: 17.35,
      z: 5,
      face: Math.PI / 2,
      vx: 0,
      vy: 10,
      front: 2.3,
      rear: -2.3,
      wide: 1.85,
      heavy: 1600,
    },
    { p, worker, frame } = city([car]),
    poses: Pose[] = [];
  assert.equal(
    p.begin(
      { x: 10, y: 20, z: 5, face: 0 },
      { sort: "Female_Adult", root: { size: 1 }, cells: upright(), speed: [0, 0, 0] },
      (pose) => {
        poses.push({ ...pose });
      },
    ),
    0,
  );
  for (let n = 0; n < 600 && p.now().falls; n += 1) {
    car.y += car.vy / 60;
    car.vy = Math.max(0, car.vy - 0.12);
    frame();
  }
  const last = poses[poses.length - 1],
    sent = worker.told.length;
  assert.ok(!last.falls && poses.filter((q) => !q.falls).length === 1);
  assert.ok(last.y > 22 && Math.abs(last.z - 5) < 0.2, `north, as the car went: ${last.y} at ${last.z}`);
  frame();
  frame();
  assert.equal(worker.told.length, sent);
});
test("each square of ground is told once, however often it is asked for", () => {
  const { p, worker, frame } = city();
  for (const x of [1, 2, 3])
    p.begin(
      { x, y: -SIDE / 2, z: 5, face: 0 },
      { sort: "Male_Adult", root: { size: 1 }, cells: upright(), speed: [0, 0, 0] },
      () => undefined,
    );
  for (let n = 0; n < 50; n += 1) frame();
  const keys = worker.told.flatMap((m) => (m.do === "tile" ? [`${m.tile.i},${m.tile.j}`] : []));
  assert.ok(keys.length > 0 && new Set(keys).size === keys.length, keys.join(" "));
});
test("a step that is late is not asked for twice", () => {
  const { p, worker } = city();
  p.begin(
    { x: 0, y: 0, z: 5, face: 0 },
    { sort: "Male_Adult", root: { size: 1 }, cells: upright(), speed: [0, 0, 0] },
    () => undefined,
  );
  for (let n = 0; n < 5; n += 1) p.step(1 / 60);
  assert.equal(worker.told.filter((m) => m.do === "tick").length, 1);
});
test("twelve fall at most, and the walls stand in the frame of the picture", () => {
  const { p, worker } = city();
  const all = Array.from({ length: 13 }, (_, k) =>
    p.begin(
      { x: k, y: -SIDE / 2, z: 5, face: 0 },
      { sort: "Male_Adult", root: { size: 1 }, cells: upright(), speed: [0, 0, 0] },
      () => undefined,
    ),
  );
  assert.deepEqual(all, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, null]);
  for (let n = 0; n < 40; n += 1) p.step(1 / 60);
  const tile = worker.told.find((m) => m.do === "tile");
  assert.ok(tile?.do === "tile");
  assert.deepEqual([...tile.tile.walls], [1, -2, 3, -4]);
});
test("a car seems as fast as it is, however uneven the frames are", () => {
  const car: Rolling = {
      of: {},
      model: "sedan",
      x: 0,
      y: 0,
      z: 5,
      face: 0,
      vx: 12,
      vy: 0,
      front: 2.3,
      rear: -2.3,
      wide: 1.85,
      heavy: 1600,
    },
    { p, worker } = city([car]);
  p.begin(
    { x: 6, y: 0, z: 5, face: 0 },
    { sort: "Male_Adult", root: { size: 1 }, cells: upright(), speed: [0, 0, 0] },
    () => undefined,
  );
  for (const dt of [0.016, 0.03, 0.008, 0.033, 0.016]) {
    car.x += car.vx * dt;
    p.step(dt);
    worker.late?.();
  }
  const ticks = worker.told.flatMap((m) => (m.do === "tick" ? [m] : []));
  ticks.slice(1).forEach((m, k) => {
    assert.ok(Math.abs((m.rides[1] - ticks[k].rides[1]) / m.dt - 12) < 0.01);
  });
});
test("a rink board stops small things wherever they meet it, also when another thing asked first", () => {
  for (const turn of [0, 0.6, Math.PI / 2])
    for (const x of [1.1, 3.37, 5.5, 5.62, 7.9]) {
      const along = [Math.cos(turn), Math.sin(turn)],
        over = [-along[1], along[0]],
        at = (far: number, off: number): [number, number, number] => [
          along[0] * far + over[0] * off,
          5.5,
          -(along[1] * far + over[1] * off),
        ],
        board = segmentSolid([0, 0], [12 * along[0], 12 * along[1]], 0.06, { bottom: 5, top: 6.1 }),
        { p, frame } = city([], (a, b, room) => [segmentPost(board, a, b, room)].filter((post) => post !== null)),
        off = { least: Infinity },
        thing = (far: number, speed: number, then: Lands) =>
          p.throws(
            {
              at: at(far, 1),
              boxes: [[0, 0, 0, 0.04, 0.04, 0.04, 0, 0, 0, 1, 1]],
              kilos: 1,
              speed: [-over[0] * speed, 0, over[1] * speed],
              hit: at(far, 1),
            },
            then,
          );
      thing(6.4, 0, () => undefined);
      thing(x, 6, (_lies, out, o) => {
        off.least = Math.min(off.least, over[0] * out[o] - over[1] * out[o + 2]);
      });
      for (let n = 0; n < 60; n += 1) frame();
      assert.ok(off.least < 0.6, `it flew to the board: ${off.least}`);
      assert.ok(off.least > 0, `through the board at ${x}, turned ${turn}: ${off.least}`);
    }
});
