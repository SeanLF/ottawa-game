import assert from "node:assert/strict";
import { test } from "node:test";
import * as R from "@dimforge/rapier3d-compat";
import crash from "../crashes/things.json" with { type: "json" };
import { type Engine, THINGS } from "./collision-groups.ts";
import { tileOf } from "./floor-colliders.ts";
import table from "./loose-objects.json" with { type: "json" };
import type { Box, Thrown } from "./loose-objects.ts";
import numbers from "./numbers.json" with { type: "json" };
import { stage } from "./simulation-setup.ts";
import { FLOATS, THING_ROW, THINGS_AT } from "./worker-messages.ts";

const E = ((R as unknown as { default?: Engine }).default ?? R) as Engine;
await E.init();
const box = (wide: number, high: number, deep: number): Box => [0, 0, 0, wide / 2, high / 2, deep / 2, 0, 0, 0, 1, 1];
const bin = (x = 0, z = 0, more: Partial<Thrown> = {}): Thrown => ({
  at: [x, 0.5, z],
  boxes: [box(0.6, 1, 0.6)],
  kilos: 32,
  speed: [0, 0, 0],
  hit: [x - 0.3, 0.5, z],
  ...more,
});
type Height = (x: number, z: number) => number;
const world = (height: Height = () => 0, walls: number[] = []) => {
  const s = stage(E),
    tells = (): void => {
      for (const [i, j] of [...s.floor.wants.values()]) s.tile(tileOf(i, j, height, walls));
    };
  for (let i = -1; i < 1; i += 1) for (let j = -1; j < 1; j += 1) s.tile(tileOf(i, j, height, walls));
  const at = (slot: number) => {
    const b = s.stuff.all.get(slot)!,
      p = b.body.translation();
    return { x: p.x, y: p.y, z: p.z, lies: b.lies, age: b.age };
  };
  return {
    s,
    at,
    goes: (seconds: number, rides: (t: number) => number[] = () => [], each: () => void = () => {}): void => {
      for (let n = 1; n <= seconds * 60; n += 1) {
        tells();
        s.step(1 / 60, rides(n / 60));
        each();
      }
    },
  };
};
test("everything that can give way has a weight", () => {
  assert.deepEqual(Object.keys(table.kilos).sort(), Object.keys(crash.things).sort());
});
test("a bin that a car hits at 50 km/h flies ahead of it, stays over the street and comes to rest", () => {
  const { s, at, goes } = world();
  let low = Infinity,
    high = 0;
  s.hull({ id: 1, form: "car", front: 2.3, rear: -2.3, wide: 1.85 });
  s.throw(0, bin(0, 0, { speed: [13.9, 0.8, 0] }));
  goes(
    9,
    (t) => {
      const v = Math.max(0, 13.9 - 7 * t);
      return [1, -2.6 + 13.9 * t - 3.5 * Math.min(t, 1.98) ** 2 - (t > 1.98 ? 13.9 * (t - 1.98) : 0), 0, 0, 0, v, 0];
    },
    () => {
      const p = at(0);
      low = Math.min(low, p.y);
      high = Math.max(high, p.y);
    },
  );
  const { x, lies, age } = at(0);
  assert.ok(x > 8 && x < 45, `${x} m`);
  assert.ok(low > 0.1 && high < 4, `between ${low} and ${high}`);
  assert.ok(lies && age < 8, `rests after ${age}`);
});
test("what is light goes further than what is heavy, when the same blow meets both", () => {
  const far = (kilos: number): number => {
    const { s, at, goes } = world();
    s.throw(0, bin(0, 0, { kilos, speed: [300 / kilos, 0, 0] }));
    goes(8);
    return at(0).x;
  };
  assert.ok(far(30) > far(90) + 1);
});
test("one thing knocks another", () => {
  const { s, at, goes } = world();
  s.throw(0, bin(0, 0, { speed: [9, 0, 0] }));
  s.throw(1, bin(2.2, 0));
  goes(6);
  assert.ok(at(1).x > 2.8, `${at(1).x}`);
});
test("nothing falls through the ground on a slope or goes through a wall", () => {
  const slope: Height = (x) => x * 0.12,
    { s, at, goes } = world(slope, [6, -8, 6, 8]);
  for (let k = 0; k < 8; k += 1)
    s.throw(k, bin(0, -3 + k * 0.8, { at: [0, 0.6, -3 + k * 0.8], speed: [6 + k * 2, 1, 0] }));
  goes(
    9,
    () => [],
    () => {
      for (let k = 0; k < 8; k += 1) {
        const p = at(k);
        assert.ok(p.y > slope(p.x, p.z) - 0.05 && p.x < 6.4, `${k}: ${p.x} ${p.y}`);
      }
    },
  );
});
test("what stands and holds stops a flying thing, and lets it by once it has given way", () => {
  const far = (standing: number[]): number => {
    const s = stage(E);
    for (let i = -1; i < 3; i += 1) for (let j = -1; j < 1; j += 1) s.tile(tileOf(i, j, () => 0, []));
    s.throw(0, bin(0, 0, { speed: [12, 0, 0] }));
    for (let n = 0; n < 300; n += 1) s.step(1 / 60, [], standing);
    return s.stuff.all.get(0)!.body.translation().x;
  };
  assert.ok(far([3, 0, 0, 0.5, 0, 0]) < 2.6 && far([]) > 5);
});
test("posts of every height that are hit at their foot fall over and lie flat, with no end in the ground", () => {
  for (const [tall, kilos] of [
    [2.6, 22],
    [4.2, 130],
    [8, 190],
    [11, 480],
  ])
    for (const speed of [9, 14, 27]) {
      const { s, at, goes } = world();
      s.throw(0, {
        at: [90, tall / 2, 40],
        boxes: [box(0.2, tall, 0.2)],
        kilos,
        speed: [speed, 0, 0],
        hit: [90, 0.55, 40],
      });
      goes(9);
      assert.ok(at(0).y < 0.25 && at(0).y > 0.05 && at(0).lies, `${tall} m at ${speed}: ${at(0).y} ${at(0).lies}`);
      assert.ok(at(0).x > 90 - tall && at(0).x < 90 + speed * 3, `${tall} m at ${speed}: ${at(0).x}`);
    }
});
test("the spot that is hit becomes as fast as the ride, and not faster", () => {
  const { s } = world();
  s.throw(0, { at: [50, 4, 0], boxes: [box(0.2, 8, 0.2)], kilos: 190, speed: [14, 0, 0], hit: [50, 0.5, 0] });
  const { body } = s.stuff.all.get(0)!,
    v = body.linvel(),
    w = body.angvel();
  assert.ok(Math.abs(v.x + w.z * 3.5 - 14) < 0.2, `${v.x} ${w.z}`);
  assert.ok(v.x > 2 && v.x < 7);
});
test("a hit that is noticed late does not shoot the thing out of the hood", () => {
  const far = (inside: number): { x: number; high: number } => {
    const { s, at, goes } = world();
    let high = 0;
    s.hull({ id: 1, form: "car", front: 2.3, rear: -2.3, wide: 1.85 });
    s.throw(0, bin(0, 0, { speed: [13.9, 0.7, 0] }));
    goes(
      8,
      (t) => {
        const v = Math.max(0, 13.9 - 7 * t),
          u = Math.min(t, 1.98);
        return [1, inside - 2.6 + 13.9 * u - 3.5 * u * u, 0, 0, 0, v, 0];
      },
      () => {
        high = Math.max(high, at(0).y);
      },
    );
    return { x: at(0).x, high };
  };
  const late = far(0.4),
    soon = far(0);
  assert.ok(late.high < 4 && Math.abs(late.x - soon.x) < 12, `${late.x} ${late.high} against ${soon.x} ${soon.high}`);
});
test("where nobody has told of the ground yet nothing sinks", () => {
  const s = stage(E);
  s.throw(0, bin(0, 0, { speed: [12, 2, 0] }));
  for (let n = 0; n < 200; n += 1) {
    s.step(1 / 60);
    assert.ok(s.stuff.all.get(0)!.body.translation().y > 0.2);
  }
});
test("the page hears of a thing that lies once, and its place is free again", () => {
  const { s, goes } = world(),
    out = new Float32Array(FLOATS);
  s.throw(3, bin());
  goes(3);
  s.write(out);
  assert.equal(out[THINGS_AT + 3 * THING_ROW], 2);
  assert.equal(s.stuff.all.size, 0);
  s.write(out);
  assert.equal(out[THINGS_AT + 3 * THING_ROW], 0);
});
test("sixty things and a car stay in the budget of the worker", () => {
  const { s, goes } = world();
  s.hull({ id: 1, form: "car", front: 2.3, rear: -2.3, wide: 1.85 });
  for (let k = 0; k < THINGS; k += 1)
    s.throw(k, bin((k % 10) * 0.9, Math.floor(k / 10) * 0.9 - 3, { speed: [6, 0, (k % 3) - 1] }));
  const from = process.cpuUsage(),
    steps = 120;
  for (let n = 0; n < steps; n += 1) goes(1 / 60, () => [1, -3 + n * 0.15, 0, 0, 0, 9, 0]);
  const { user, system } = process.cpuUsage(from),
    each = (user + system) / 1000 / steps;
  console.log(`# sixty things: ${each.toFixed(2)} ms of work a step`);
  assert.ok(each < 12, `${each} ms`);
  assert.equal(THINGS, numbers.things.alive);
});
