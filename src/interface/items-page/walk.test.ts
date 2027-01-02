import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { type Box, solids } from "../../base/core/solid-registry.ts";
import { carries, SOLE, STEP, underfoot } from "../../play/player/treads.ts";
import { passes } from "../../play/player/wall-clearance.ts";
import data from "./items.json" with { type: "json" };
import { firm, shellOf } from "./solid.ts";

const FLOOR = data.field.height,
  TAKES = STEP.up + SOLE;

const finish = (run: ReturnType<typeof shellOf>) => {
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value && firm(new MeshBVH(step.value, { indirect: true }));
};

const box = (w: number, h: number, d: number, x = 0, y = 0, lift = 0): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  mesh.position.set(x, FLOOR + lift + h / 2, -y);
  return mesh;
};

const group = (...meshes: THREE.Object3D[]): THREE.Group => {
  const own = new THREE.Group();
  own.add(...meshes);
  own.updateMatrixWorld(true);
  return own;
};

const storeOf = (object: THREE.Object3D, kind?: { source: string; height: number }) => {
  const made = finish(shellOf(object, kind));
  assert.ok(made);
  const store = solids();
  store.add(made.solid, () => true, made.box);
  return { made, store };
};

const roofOf = (store: ReturnType<typeof solids>, x: number, y: number, lift: number): number => {
  store.settle(x, y, FLOOR + lift);
  const top = store.top(x, y, FLOOR + lift);
  return Number.isFinite(top) ? Math.max(0, top - FLOOR) : 0;
};

const walk = (
  store: ReturnType<typeof solids>,
  from: readonly [number, number],
  dir: readonly [number, number],
  most = 400,
  liftAt?: (step: number, y: number) => number,
) => {
  const length = Math.hypot(dir[0], dir[1]),
    dx = dir[0] / length,
    dy = dir[1] / length,
    speed = 0.05;
  let [x, y] = from,
    lift = 0;
  const free = (a: number, b: number, feet: number): boolean =>
    passes((px, py) => roofOf(store, px, py, feet) > feet + TAKES, x, y, a, b);
  for (let k = 0; k < most; k += 1) {
    const feet = liftAt ? liftAt(k, y) : lift,
      nx = x + dx * speed,
      ny = y + dy * speed;
    if (!free(nx, ny, feet)) break;
    x = nx;
    y = ny;
    const roof = (a: number, b: number): number => roofOf(store, a, b, feet),
      base = carries(underfoot(roof, x, y, feet, TAKES), feet, TAKES);
    lift = base > 0 ? Math.min(base, lift + speed) : Math.max(0, lift - speed);
  }
  return { x, y, lift };
};

const stopBefore = (object: THREE.Object3D, edge: number, kind?: { source: string; height: number }): number => {
  const { store } = storeOf(object, kind),
    { y } = walk(store, [0, -4], [0, 1]);
  assert.ok(y <= edge, `entered ${edge - y} m into the exhibit`);
  assert.ok(edge - y <= 0.6, `stopped ${edge - y} m before the exhibit`);
  return y;
};

test("walking straight at a bench, car, person, tree trunk and wall stops at its edge", () => {
  stopBefore(group(box(1.8, 1, 0.6)), -0.3);
  stopBefore(group(box(1.8, 1.5, 4.2)), -2.1);
  const person = group();
  person.position.set(0, FLOOR, 0);
  stopBefore(person, -data.collision.person, { source: "person", height: 1.8 });
  const trunk = group();
  trunk.position.set(0, FLOOR, 0);
  trunk.userData.solidTrunk = { high: 10, rounds: [{ x: 0, y: 0, r: 0.3 }] };
  stopBefore(trunk, -0.3);
  stopBefore(group(box(4, 3, 0.4)), -0.2);
});

test("a table above the step height stops a walk, and after a jump he stands on it", () => {
  const { store } = storeOf(group(box(1.5, 1, 1))),
    stopped = walk(store, [0, -4], [0, 1]);
  assert.ok(stopped.y < -0.5 && stopped.y >= -1.1);
  let [x, y] = [0, stopped.y],
    lift = 1.2,
    takes = TAKES;
  const free = (a: number, b: number): boolean =>
    passes((px, py) => roofOf(store, px, py, lift) > lift + takes, x, y, a, b);
  for (let k = 0; k < 30 && y < -1e-6; k += 1) {
    if (free(x, y + 0.05)) y += 0.05;
  }
  assert.ok(y > -1e-6 && y <= 0.5, `${y}`);
  const roof = (a: number, b: number): number => roofOf(store, a, b, lift),
    standing = carries(underfoot(roof, x, y, lift, takes), lift, takes);
  assert.ok(Math.abs(standing - (1 + SOLE)) < 0.01, `${standing}`);
});

test("walking between two exhibits is free", () => {
  const left = finish(shellOf(group(box(1, 1.5, 4, -1.5, 0)))),
    right = finish(shellOf(group(box(1, 1.5, 4, 1.5, 0))));
  assert.ok(left && right);
  const store = solids(),
    boxOf = (made: typeof left): Box => made!.box;
  store.add(left.solid, () => true, boxOf(left));
  store.add(right.solid, () => true, boxOf(right));
  const end = walk(store, [0, -2.8], [0, 1], 200);
  assert.ok(end.y > 2.7, `stopped at ${end.y}`);
});

test("a building doorway stays open while its wall stops a walk", () => {
  const doorway = group(box(1.4, 4, 0.4, -1.3), box(1.4, 4, 0.4, 1.3), box(1.2, 1.8, 0.4, 0, 0, 2.2)),
    { made, store } = storeOf(doorway);
  assert.equal(made.solid.top(0, 0, FLOOR), -Infinity);
  const through = walk(store, [0, -3], [0, 1], 140);
  assert.ok(through.y > 2.9, `doorway stopped at ${through.y}`);
  const wall = walk(store, [-1.3, -3], [0, 1], 140);
  assert.ok(wall.y < -0.05 && wall.y >= -0.8, `wall stopped at ${wall.y}`);
});

test("a low step is taken in stride", () => {
  const { store } = storeOf(group(box(1.5, 0.5, 1))),
    end = walk(store, [0, -2], [0, 1], 40);
  assert.ok(end.y > 0, `low step stopped at ${end.y}`);
  assert.ok(Math.abs(end.lift - (0.5 + SOLE)) < 0.01, `${end.lift}`);
});

test("a flight of stairs is climbed step by step", () => {
  for (const [rise, run] of [
    [0.17, 0.3],
    [0.2, 0.26],
    [0.15, 0.4],
  ]) {
    const steps = 9,
      { store } = storeOf(
        group(
          ...Array.from({ length: steps }, (_, k) => box(3, rise * (k + 1), run, 0, k * run)),
          box(3, rise * steps, 3, 0, steps * run + 1.5 - run / 2),
        ),
      ),
      top = walk(store, [0, -2], [0, 1], 140);
    assert.ok(top.y > steps * run, `${rise}: stopped at ${top.y}, ${top.lift} m up`);
    assert.ok(Math.abs(top.lift - rise * steps - SOLE) < 0.02, `${rise}: ${top.lift} m up`);
  }
});
