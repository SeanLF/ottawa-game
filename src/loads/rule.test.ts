import assert from "node:assert/strict";
import { test } from "node:test";
import * as R from "@dimforge/rapier3d-compat";
import { tileOf } from "../physics/floor.ts";
import type { Engine } from "../physics/groups.ts";
import { stage } from "../physics/world.ts";
import weights from "../traffic/weights.json" with { type: "json" };
import { boxOf, comes, forgotten, isLow, loads, looks, numbers, piecesOf, spares, touches, weighs } from "./rule.ts";

const E = ((R as unknown as { default?: Engine }).default ?? R) as Engine;
await E.init();
const logs = loads["timber-truck"],
  TRUCK = { front: 4.36, rear: -5.48, wide: 2.48 };
/** Lets the logs of a truck go that stands or drives east on a slope, and gives the stage and where they are. */
const drops = (speed: number, slope = 0, trucks = 1) => {
  const s = stage(E),
    ground = (_: number, z: number): number => z * slope,
    tells = (): void => {
      for (const [i, j] of [...s.floor.wants.values()]) s.tile(tileOf(i, j, ground, []));
    };
  for (let i = -1; i < 2; i += 1) for (let j = -1; j < 2; j += 1) s.tile(tileOf(i, j, ground, []));
  for (let n = 0; n < trucks; n += 1) {
    s.hull({ id: n + 1, form: "bed", ...TRUCK });
    piecesOf(logs).forEach(({ at: [x, y, z], leaves: [left, up, ahead], half, kilos }, k) => {
      const at: [number, number, number] = [z, y, -x - n * 14];
      s.throw(n * 12 + k, {
        at,
        boxes: [boxOf({ half }, [0, Math.SQRT1_2, 0, Math.SQRT1_2])],
        kilos,
        speed: [speed + ahead, up, -left],
        hit: at,
        dense: logs.dense,
        round: true,
        rode: true,
        pile: n,
      });
    });
  }
  const all = [...s.stuff.all.values()],
    took: number[] = [];
  return {
    s,
    all,
    took,
    at: () => all.map((b) => b.body.translation()),
    goes: (seconds: number, each: () => void = () => {}): void => {
      for (let n = 1; n <= seconds * 60; n += 1) {
        tells();
        const t = performance.now();
        s.step(
          1 / 60,
          Array.from({ length: trucks }, (_, k) => [k + 1, (speed * n) / 60, 0, -k * 14, 0, speed, 0]).flat(),
        );
        took.push(performance.now() - t);
        each();
      }
    },
  };
};
test("a truck carries 10 to 16 logs that touch no other and lie between its stakes", () => {
  const all = logs.logs;
  assert.ok(all.length >= 10 && all.length <= 16);
  all.forEach(([x, y, r], k) => {
    assert.ok(Math.abs(x) + r < 1.09);
    for (const [a, b, q] of all.slice(0, k)) assert.ok(Math.hypot(x - a, y - b) >= r + q, `${k}`);
  });
});
test("a standing truck gets rid of all its logs, to the left and not through the other stakes, and none goes under the street or flies", () => {
  const { all, at, goes } = drops(0);
  let high = 0;
  goes(16, () => {
    for (const [k, p] of at().entries()) {
      high = Math.max(high, p.y);
      assert.ok(p.y > all[k].thick * 0.6, `${k} is at ${p.y}`);
    }
  });
  assert.ok(high < 3, `${high}`);
  for (const p of at()) assert.ok(p.z < -1.3 && p.y < 1.2, `${p.x} ${p.y} ${p.z}`);
  assert.ok(all.every((b) => b.lies));
});
test("logs keep the speed of the truck", () => {
  const { at, goes } = drops(13.9);
  goes(6);
  for (const p of at()) assert.ok(p.x > 12, `${p.x}`);
});
test("logs roll on down a street that falls, and on a flat one they stay near", () => {
  const far = (slope: number): number => {
    const { at, goes } = drops(0, slope);
    goes(10);
    return Math.min(...at().map((p) => p.z));
  };
  const flat = far(0);
  assert.ok(flat > -22, `${flat}`);
  assert.ok(far(0.08) < flat - 4, `${far(0.08)} ${flat}`);
});
test("while the logs of a truck lie on each other, none of them is taken for lying before the rest", () => {
  const { all, goes } = drops(0);
  goes(12, () => {
    const dry = all.filter((b) => b.lies).length;
    assert.ok(dry === 0 || dry === all.length);
  });
});
test("a truck opens before its load comes, and is empty and open at the end", () => {
  const at = (t: number) => looks(logs, { does: "drops", since: 0 }, t);
  assert.deepEqual(at(0), { open: 0, gone: 0 });
  for (let t = 0; t < logs.opens; t += 0.02) assert.ok(at(t).gone === 0 || at(t).open > 0.5);
  assert.deepEqual(at(logs.opens + 0.01), looks(logs, { does: "bare" }, 0));
});
test("an open truck is low until it is loaded again, or it would throw up the logs that still lie on it", () => {
  const high = (form: "bed" | "flat"): number => {
    const { s, at, goes } = drops(0);
    let most = 0;
    goes(0.5);
    s.hull({ id: 1, form, ...TRUCK });
    s.traffic.clears();
    s.hull({ id: 1, form, ...TRUCK });
    goes(3, () => {
      most = Math.max(most, ...at().map((p) => p.y));
    });
    return most;
  };
  assert.ok(high("bed") < 3);
  assert.ok(high("flat") > 3);
  assert.deepEqual(
    [{ does: "full" } as const, { does: "drops", since: 0 } as const, { does: "bare" } as const].map(isLow),
    [false, true, true],
  );
});
test("an empty truck is lighter, by no more than half", () => {
  assert.ok(weighs(logs) > 4000 && weighs(logs) < weights.his["timber-truck"] / 2, `${weighs(logs)}`);
});
test("no more than so many lie about, and the oldest that he cannot see goes first", () => {
  const all = Array.from({ length: numbers.most }, (_, k) => ({ x: k, y: 0, since: 100 - k })),
    him = { x: 0, y: 0 };
  assert.deepEqual(
    spares(all, 0, () => false, him),
    [],
  );
  assert.deepEqual(
    spares(all, 2, (o) => o.x > 40, him).map((o) => o.x),
    [40, 39],
  );
  assert.deepEqual(
    spares(all, 2, () => true, him).map((o) => o.x),
    [numbers.most - 1, numbers.most - 2],
  );
});
test("nothing goes before his eyes unless he is far off", () => {
  const one = { x: 0, y: 0, since: 0 };
  assert.equal(forgotten(one, 1e5, true, 10), false);
  assert.equal(forgotten(one, 1e5, false, 10), true);
  assert.equal(forgotten(one, 1, false, 10), false);
  assert.equal(forgotten(one, 1, true, numbers.far + 1), true);
});
test("a log knows who is in its way, and when", () => {
  const log = { x: 0, y: 0, ax: 0, ay: 3, r: 0.2 };
  assert.ok(Math.abs(comes(log, 2, 0, { x: 4, y: 2.8 }, 0.3)! - 2) < 0.01);
  assert.equal(comes(log, 2, 0, { x: 4, y: 4 }, 0.3), null);
  assert.equal(comes(log, 2, 0, { x: -4, y: 0 }, 0.3), null);
  assert.equal(comes(log, 0, 0, { x: 0.1, y: 0 }, 0.3), null);
});
test("a log touches a car where the car is, and the way out leads away from the car", () => {
  const car = { x: 0, y: 0, dx: 1, dy: 0, front: 2.3, rear: -2.3, wide: 1.8 };
  assert.equal(touches({ x: 3.5, y: 0, ax: 0, ay: 2.9, r: 0.2 }, car), null);
  const hit = touches({ x: 2.4, y: 0.4, ax: 0, ay: 2.9, r: 0.2 }, car);
  assert.ok(hit && hit.n.x === 1 && Math.abs(hit.n.y) < 1e-9);
});
test("48 logs cost the worker less than 2 ms a step", () => {
  const { took, goes } = drops(0, 0.03, 4);
  goes(5);
  const sorted = took.slice(20).sort((a, b) => a - b);
  console.log(`48 logs: middle ${sorted[sorted.length >> 1].toFixed(2)} ms, longest ${sorted.at(-1)!.toFixed(2)} ms`);
  assert.ok(sorted[sorted.length >> 1] < 2);
});
