import assert from "node:assert/strict";
import { test } from "node:test";
import * as R from "@dimforge/rapier3d-compat";
import type { Engine } from "./collision-groups.ts";
import { tileOf } from "./floor-colliders.ts";
import { stage } from "./simulation-setup.ts";
import type { Skid } from "./skid-marks.ts";

const E = ((R as unknown as { default?: Engine }).default ?? R) as Engine;
await E.init();
type Height = (x: number, z: number) => number;
const HULL = { form: "car", front: 2.3, rear: -2.3, wide: 1.85 } as const,
  car = (more: Partial<Skid> = {}): Skid => ({
    hull: HULL,
    at: [0, 0, 0],
    turn: 0,
    kilos: 1600,
    speed: [0, 0],
    spin: 0,
    ...more,
  });
const runs = (
  all: readonly Skid[],
  {
    height = () => 0,
    walls = [],
    standing = [],
    seconds = 8,
    each = () => {},
  }: {
    height?: Height;
    walls?: number[];
    standing?: number[];
    seconds?: number;
    each?: (s: ReturnType<typeof stage>) => void;
  } = {},
) => {
  const s = stage(E);
  for (let i = -1; i < 1; i += 1) for (let j = -1; j < 1; j += 1) s.tile(tileOf(i, j, height, walls));
  all.forEach((c, k) => {
    s.skid(k, c);
  });
  for (let n = 0; n < seconds * 60; n += 1) {
    for (const [i, j] of [...s.floor.wants.values()]) s.tile(tileOf(i, j, height, walls));
    s.step(1 / 60, [], standing);
    each(s);
  }
  return all.map((_, k) => {
    const c = s.cars.all.get(k)!,
      p = c.body.translation(),
      q = c.body.rotation();
    return { x: p.x, y: p.y, z: p.z, turn: 2 * Math.atan2(q.y, q.w), lies: c.lies, age: c.age };
  });
};
test("a car that slides sideways stops sooner than one that rolls on, and both stand in the end", () => {
  const [on] = runs([car({ speed: [10, 0] })]),
    [off] = runs([car({ speed: [0, 10] })]);
  assert.ok(on.lies && off.lies && on.x > off.z + 2 && off.z > 5 && on.x < 16, `${on.x} ${off.z}`);
});
test("a blow at its tail turns it by a good part of a circle, and its tires end that within two seconds", () => {
  const [c] = runs([car({ speed: [0, 3], spin: 3.2 })]);
  assert.ok(Math.abs(c.turn) > 0.5 && Math.abs(c.turn) < 2.6 && c.age < 2.6, `${c.turn} ${c.age}`);
});
test("a wall and a tree hold it", () => {
  const [wall] = runs([car({ speed: [16, 0] })], { walls: [6, -8, 6, 8] }),
    [tree] = runs([car({ speed: [16, 0] })], { standing: [6, 0, 0, 0.3, 0, 0] });
  assert.ok(wall.x < 3.9 && wall.x > 1, `${wall.x}`);
  assert.ok(tree.x < 3.6 && tree.x > 1, `${tree.x}`);
});
test("one sliding car pushes another, and a heavy one pushes further", () => {
  const far = (kilos: number): number => runs([car({ speed: [9, 0], kilos }), car({ at: [5.2, 0, 0] })])[1].x;
  assert.ok(far(1600) > 5.6 && far(4200) > far(1600) + 0.5, `${far(1600)} ${far(4200)}`);
});
test("two cars that stand inside each other come apart, and neither gets faster than it was", () => {
  let seed = 7;
  const span = (a: number, b: number): number => a + ((b - a) * (seed = (seed * 16807) % 2147483647)) / 2147483647;
  for (let n = 0; n < 60; n += 1) {
    const v = span(0, 8),
      other = car({ at: [span(3.2, 4.6), span(-0.25, 0.25), span(-1.4, 1.4)], turn: span(-1.5, 1.5) });
    runs([car({ speed: [v, 0] }), other], {
      seconds: 1,
      each: (s) => {
        for (const { body } of s.cars.all.values()) {
          const w = body.linvel();
          assert.ok(Math.hypot(w.x, w.z) < v + 1, `${n} ${v} ${Math.hypot(w.x, w.z)}`);
        }
      },
    });
  }
});
test("it stays on its ground, uphill and over a kerb", () => {
  const hill: Height = (x) => x * 0.08 + (x > 4 ? 0.15 : 0);
  runs([car({ speed: [12, 2] })], {
    height: hill,
    each: (s) => {
      const p = s.cars.all.get(0)!.body.translation();
      assert.ok(Math.abs(p.y - hill(p.x, p.z)) < 0.2, `${p.x} ${p.y}`);
    },
  });
});
test("a second blow while it slides sends it on", () => {
  let n = 0;
  const [c] = runs([car({ speed: [4, 0] })], {
    each: (s) => {
      n += 1;
      if (n === 20) s.kick(0, { vx: 0, vz: 8, spin: 0 });
    },
  });
  assert.ok(c.z > 3, `${c.z}`);
});
