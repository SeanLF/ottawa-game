import assert from "node:assert/strict";
import { test } from "node:test";
import type { Engine } from "../player/drive.ts";
import { limps } from "../player/flat.ts";
import { parked, rows } from "../player/move.ts";
import { smoothed } from "../player/route.ts";
import { across, pops } from "./bar.ts";
import { town } from "./chased.ts";
import { sees } from "./chase.ts";
import { ahead, along, goes, type Hull, meets } from "./pilot.ts";
import { begun, type City, type Him, pursued, rules } from "./pursuit.ts";

const bar = across({ x: 0, y: 0, face: 0 }, rules.bar, 0),
  SIZE = { front: 2.53, rear: -2.44, wide: 2.1 },
  OWN = { front: 2.4, rear: -2.3, wide: 1.9 };
/** Drives along these places at this speed: whether he touches one of the cars, and whether he meets the spikes. */
const passes = (way: number[], speed: number): { hits: boolean; flat: boolean } => {
  const line = smoothed(way, 8, 2),
    at = { x: way[0], y: way[1] },
    m = parked(0),
    cars: Hull[] = bar.posts.map((p) => ({
      ...SIZE,
      x: p.x,
      y: p.y,
      z: 0,
      dx: Math.cos(p.face),
      dy: Math.sin(p.face),
      v: 0,
    }));
  let k = 0,
    hits = false,
    flat = false;
  m.vx = speed;
  for (let t = 0; t < 12 && at.x < 28; t += 1 / 60) {
    k = along(line, k, at);
    goes(rows.car.engine as Engine, at, m, ahead(line, k, 5), speed, 1 / 60);
    const to = { x: at.x + m.vx / 60, y: at.y + m.vy / 60 };
    flat ||= pops(bar, at, to, OWN.wide, rules.bar);
    Object.assign(at, to);
    hits ||= cars.some((c) => meets(at, m.face, OWN, c) !== null);
  }
  return { hits, flat };
};
test("straight on he meets the spikes, and with skill he drives round both cars without them", () => {
  assert.deepEqual(passes([-45, 0, 40, 0], 14).flat, true);
  assert.deepEqual(
    passes([-45, 0, -30, 1, -18, 3.7, -13, 3.7, -5, 0, 0, -0.9, 4, -0.4, 10, 3.4, 14, 4, 18, 3.6, 40, 0], 7),
    { hits: false, flat: false },
  );
});
test("flat tires cost grip and speed, and only a car has tires that burst", () => {
  const flat = limps(rows.car).engine,
    whole = rows.car.engine;
  assert.ok(flat && whole && flat.grip < whole.grip * 0.7 && flat.top < whole.top * 0.6);
  assert.equal(limps(rows.bike), rows.bike);
});
test("with four leaves two police cars stand across the street ahead of him, and drive off when he is past", () => {
  const { lanes, solid } = town(),
    him: Him = {
      x: 300,
      y: 718.3,
      z: 0,
      face: 0,
      dx: 1,
      dy: 0,
      vx: 0,
      vy: 0,
      v: 0,
      speed: 8,
      front: 2.4,
      rear: -2.3,
      wide: 1.9,
      sits: "car",
      heavy: 1600,
      gone: false,
      calm: false,
      seen: 1,
    },
    chase = begun();
  let n = 3,
    both = 0,
    laid = 0,
    left = Infinity;
  const toss = (): number => {
      n = (n * 1664525 + 1013904223) % 4294967296;
      return n / 4294967296;
    },
    city: City = {
      lanes,
      solid,
      things: () => [],
      people: () => [],
      sees: (a, b, far) => sees(a, b, far, solid),
      inView: (p) => sees(him, p, 90, solid),
      enters: () => true,
      leaves: () => {},
    };
  for (let t = 0; t < 70; t += 1 / 60) {
    if (him.x < 1150) {
      him.vx = him.v = him.speed = 8;
      him.x += 8 / 60;
    } else him.vx = him.v = him.speed = 0;
    pursued(
      chase,
      him,
      city,
      { leaves: 4, also: true, t, dt: 1 / 60, toss },
      { ...rules, near: { ...rules.near, places: [] } },
    );
    const stand = chase.cars.filter((c) => c.blocks && c.stands);
    if (stand.length === 2) {
      both = Math.max(both, 2);
      assert.ok(
        stand.every((c) => Math.abs(Math.sin(c.m.face)) > 0.8),
        "across the street",
      );
    }
    if (chase.bar?.laid) laid = t;
    if (both && !chase.cars.some((c) => c.blocks)) left = Math.min(left, t);
  }
  assert.equal(both, 2);
  assert.ok(laid > 0 && left < 70);
});
