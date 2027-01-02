import assert from "node:assert/strict";
import { test } from "node:test";
import {
  boxed,
  broken,
  fire,
  given,
  HANDS,
  handsAt,
  helped,
  loaded,
  pushed,
  REST,
  reload,
  type Spring,
  settle,
  sprung,
  stepped,
  struck,
} from "./gun-state.ts";

const make = { rounds: 3, every: 0.2, reloads: 1.5 },
  way = (x: number, y: number, z: number): [number, number, number] => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  };
test("a held trigger fires no faster than the gun can, and an empty gun loads itself", () => {
  let gun = loaded(make),
    bangs = 0;
  for (let t = 0; t < 0.59; t += 0.01) {
    const next = fire(gun, make, t);
    gun = next.gun;
    if (next.bang) bangs += 1;
  }
  assert.equal(bangs, 3);
  assert.equal(gun.rounds, 0);
  assert.equal(fire(gun, make, 1).bang, false);
  assert.equal(fire(gun, make, 2.2).bang, true);
});
test("loading a full gun does nothing, and loading twice does not start again", () => {
  assert.equal(reload(loaded(make), make, 0).filled, null);
  const once = reload(fire(loaded(make), make, 0).gun, make, 1);
  assert.equal(reload(once, make, 2).filled, once.filled);
  assert.equal(settle(once, make, 2.6).rounds, 3);
});
test("a gun that takes its rounds one by one fires before it is full, with what is in it", () => {
  const six = { rounds: 6, every: 0.4, reloads: 0.7, one: true },
    empty = { ...loaded(six), rounds: 0 },
    now = reload(empty, six, 10);
  assert.deepEqual(
    [10, 10.69, 10.71, 12.2, 14.19, 14.21].map((t) => settle(now, six, t).rounds),
    [0, 0, 1, 3, 5, 6],
  );
  const shut = fire(now, six, 12.2);
  assert.deepEqual([shut.bang, shut.gun.rounds, shut.gun.filled], [false, 3, null]);
  const shot = fire(shut.gun, six, 12.3);
  assert.deepEqual([shot.bang, shot.gun.rounds], [true, 2]);
  assert.equal(fire(now, six, 10.3).gun.filled, now.filled, "with nothing in it he has to go on");
  for (let t = 10; t < 14.2; t += 0.01) {
    const at = handsAt(now, six, t);
    assert.ok(at > 0 && at < 0.93, `${at} at ${t}`);
  }
});
test("a shot meets the nearest body, tells head from trunk, and stops at a wall before it", () => {
  const near = { x: 10, y: 0, z: 0, face: Math.PI, size: 1 },
    far = { ...near, x: 14 },
    eye: [number, number, number] = [0, 0, 1.6];
  assert.equal(struck(eye, way(9.76, 0, -0.08), [far, near], 50)?.part, "head");
  assert.equal(struck(eye, way(10, 0, -0.6), [far, near], 50)?.body, near);
  assert.equal(struck(eye, way(10, 0, -0.6), [far, near], 50)?.part, "chest");
  assert.equal(struck(eye, way(10, 0, -0.6), [near], 6), null);
  assert.equal(struck(eye, way(10, 2, 0), [near], 50), null);
  assert.equal(struck(eye, way(-1, 0, 0), [near], 50), null);
});
const body = { x: 10, y: 0, z: 0, face: Math.PI, size: 1 },
  eye: [number, number, number] = [0, 0, 1.6];
test("a near miss is bent onto the body, a clear miss is left alone", () => {
  const near = way(10, 0.33, -0.6),
    wide = way(10, 2, -0.6),
    cone = 0.02;
  assert.equal(struck(eye, near, [body], 90), null);
  assert.notEqual(struck(eye, helped(eye, near, [body], cone, 90), [body], 90), null);
  assert.deepEqual(helped(eye, wide, [body], cone, 90), wide);
});
test("the kick goes up at once, comes back to rest and never swings far below", () => {
  let kick: Spring = { at: 0, speed: 1 },
    high = 0,
    low = 0,
    when = 0;
  for (let t = 0; t < 1; t += 1 / 60) {
    kick = sprung(kick, 1 / 60);
    if (kick.at > high) {
      high = kick.at;
      when = t;
    }
    low = Math.min(low, kick.at);
  }
  assert.ok(high > 0.015 && high < 0.04 && when < 0.1, `${high} ${when}`);
  assert.ok(Math.abs(kick.at) < 1e-4 && low > -high * 0.08);
});
test("a hit says which part it met, how high, and on which side as the body sees it", () => {
  const at = (y: number, z: number) => struck([0, y, z], [1, 0, 0], [{ ...body, lean: 0 }], 50);
  assert.deepEqual(
    [1.52, 1.2, 0.9, 0.5].map((z) => at(0, z)?.part),
    ["head", "chest", "belly", "leg"],
  );
  assert.ok(Math.abs((at(0, 0.9)?.high ?? 0) - 0.9) < 1e-9);
  assert.deepEqual(
    [-0.2, 0, 0.2].map((y) => at(y, 1.2)?.side),
    ["left", "middle", "right"],
  );
  assert.equal(struck([0, 0, 0.9], [1, 0, 0], [{ ...body, size: 0.6, lean: 0 }], 50)?.part, "head");
});
test("a car stops a shot at the side that faces him, and one beside it or behind the reach does not", () => {
  const car = { x: 10, y: 0, z: 0, dx: 0, dy: 1, front: 2, rear: -2, half: 0.9, low: 0.2, high: 1.4 },
    side = boxed([0, 1, 1], [1, 0, 0], [car], 50);
  assert.ok(side && Math.abs(side.far - 9.1) < 1e-9);
  assert.deepEqual(
    side.normal.map((v) => v + 0),
    [-1, 0, 0],
  );
  assert.deepEqual(
    boxed([10, 9, 1], [0, -1, 0], [car], 50)?.normal.map((v) => v + 0),
    [0, 1, 0],
  );
  assert.deepEqual(
    boxed([10, 0, 5], [0, 0, -1], [car], 50)?.normal.map((v) => v + 0),
    [0, 0, 1],
  );
  assert.equal(boxed([0, 3, 1], [1, 0, 0], [car], 50), null);
  assert.equal(boxed([0, 0, 1.8], [1, 0, 0], [car], 50), null);
  assert.equal(boxed([0, 0, 1], [1, 0, 0], [car], 9), null);
  assert.equal(boxed([0, 0, 1], [-1, 0, 0], [car], 50), null);
  assert.equal(boxed([0, 0, 1], [1, 0, 0], [{ ...car, x: 20 }, car], 50)?.box, car);
});
test("what he holds swings once past its rest and is still again within half a second", () => {
  let gun: Spring = pushed(REST, 1),
    high = 0,
    low = 0;
  for (let t = 0; t < 0.5; t += 1 / 60) {
    gun = sprung(gun, 1 / 60, HANDS);
    high = Math.max(high, gun.at);
    low = Math.min(low, gun.at);
  }
  assert.ok(low < -high * 0.08 && low > -high * 0.4, `${high} ${low}`);
  assert.ok(Math.abs(gun.at) < high * 0.03);
});
test("loading goes out, in, slide, each once, however long a frame takes", () => {
  const all: string[] = [];
  for (let k = 0; k <= 60; k += 1) all.push(...stepped(k / 60, (k + 1) / 60));
  assert.deepEqual(all, ["out", "in", "slide"]);
  assert.deepEqual(stepped(0, 1), all);
});
test("a sprint breaks loading off, and an empty gun begins again at the next pull", () => {
  let gun = loaded(make);
  for (const t of [0, 0.3, 0.6]) gun = fire(gun, make, t).gun;
  assert.notEqual(gun.filled, null);
  gun = broken(gun);
  assert.equal(settle(gun, make, 9).rounds, 0);
  assert.equal(fire(gun, make, 9).gun.filled, 9 + make.reloads);
});
test("who carries rounds runs out of them, loads only what is left, and a box brings two magazines", () => {
  let gun = loaded(make, 4),
    bangs = 0;
  for (let t = 0; t < 20; t += 0.05) {
    const next = fire(gun, make, t);
    gun = next.gun;
    if (next.bang) bangs += 1;
  }
  assert.deepEqual([bangs, gun.rounds, gun.spare, gun.filled], [7, 0, 0, null]);
  assert.equal(given(gun, make).spare, 6);
  const six = { rounds: 6, every: 0.4, reloads: 0.7, one: true },
    two = reload({ ...loaded(six, 2), rounds: 1 }, six, 0);
  assert.deepEqual(
    [
      settle(two, six, 0.8).rounds,
      settle(two, six, 0.8).spare,
      settle(two, six, 1.5).rounds,
      settle(two, six, 1.5).spare,
    ],
    [2, 1, 3, 0],
  );
});
