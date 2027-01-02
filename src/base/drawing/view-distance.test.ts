import assert from "node:assert/strict";
import { test } from "node:test";
import { cellsWithin } from "../../interface/browser-page/loading-curtain.ts";
import limits from "../idle-work/limits.json" with { type: "json" };
import levels from "../quality/levels.json" with { type: "json" };
import { borrows, drops, farFrom, MOST, passing, takes, worth } from "./view-distance.ts";

const REACH = 760,
  FORGET = 1150,
  CELL = 128;
test("a block is never fetched only to be dropped again, standing, running or on a long jump", () => {
  let kept = 0;
  for (const look of [0, 0.7, 2.4, 4])
    for (const speed of [0, 60])
      for (const goal of [null, { x: 2600, y: -900 }]) {
        const me = { x: 528, y: 176, vx: speed * Math.cos(look), vy: speed * Math.sin(look), look };
        for (let i = -20; i < 32; i += 1)
          for (let j = -20; j < 20; j += 1) {
            const x = (i + 0.5) * CELL,
              y = (j + 0.5) * CELL;
            if (worth(x, y, me, goal, REACH, FORGET) === Infinity) continue;
            kept += 1;
            assert.ok(farFrom(x, y, me, goal) < FORGET, `${x},${y} would be fetched and dropped`);
          }
      }
  assert.ok(kept > 500);
});
test("whoever has rested somewhere can turn round without a single block being fetched", () => {
  const me = { x: 371, y: 696, vx: 0, vy: 0, look: 0 },
    up = new Map<string, number>(),
    cells: [string, number, number][] = [];
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++) {
      const x = (Math.floor(me.x / CELL) + i) * CELL + 64,
        y = (Math.floor(me.y / CELL) + j) * CELL + 64;
      cells.push([`${x},${y}`, x, y]);
    }
  const law = (away: (k: string) => number) => ({ away, need: () => false, forget: FORGET, most: MOST, gap: CELL }),
    next = (look: number, idle: boolean) => {
      let best: [string, number] | null = null,
        least = Infinity;
      for (const [k, x, y] of cells) {
        const far = farFrom(x, y, me, null),
          v =
            up.has(k) ||
            !takes(
              law((o) => up.get(o) ?? far),
              [...up.keys()],
              k,
            )
              ? Infinity
              : worth(x, y, { ...me, look }, null, REACH, FORGET, idle);
        if (v < least) [best, least] = [[k, far], v];
      }
      return best;
    };
  for (let b = next(0, false); b; b = next(0, false)) up.set(...b);
  assert.ok(next(Math.PI, false));
  for (let b = next(0, true); b; b = next(0, true)) up.set(...b);
  assert.ok(up.size <= MOST);
  for (let look = 0; look < 6.3; look += 0.2) assert.equal(next(look, false), null);
});
test("a walk round corners keeps to the lid, builds little again and leaves no hole nearby", () => {
  const up = new Map<string, [number, number]>(),
    far = ([i, j]: [number, number]) => Math.hypot(i * CELL + 64 - x, j * CELL + 64 - y),
    law = { away: far, need: () => false, forget: FORGET, most: MOST, gap: CELL };
  let x = 10,
    y = 8,
    built = 0,
    walked = 0,
    ahead = 0,
    steps = 0;
  const live = (vx: number, vy: number, look: number): void => {
    for (let k = 0; k < 5; k++) {
      const all = [...up.values()];
      let best: [number, number] | null = null,
        least = Infinity;
      for (let a = -9; a <= 9; a++)
        for (let b = -9; b <= 9; b++) {
          const at: [number, number] = [Math.floor(x / CELL) + a, Math.floor(y / CELL) + b],
            v =
              up.has(at.join()) || !takes(law, all, at)
                ? Infinity
                : worth(at[0] * CELL + 64, at[1] * CELL + 64, { x, y, vx, vy, look }, null, 760, 1150);
          if (v < least) [best, least] = [at, v];
        }
      if (!best) break;
      up.set(best.join(), best);
      built += 1;
    }
    for (const at of drops(law, [...up.values()])) up.delete(at.join());
  };
  for (let k = 0; k < 60; k++) live(0, 0, 0);
  built = 0;
  for (const turn of [0, 1, 2, 3, 0, 3, 2, 1, 0, 0, 1, 1, 2, 2, 3, 3])
    for (let s = 0; s < 260; s += 5) {
      const look = (turn * Math.PI) / 2;
      x += Math.cos(look) * 5;
      y += Math.sin(look) * 5;
      walked += 5;
      live(Math.cos(look) * 1.5, Math.sin(look) * 1.5, look);
      assert.ok(up.size <= MOST);
      let sight = 0;
      while (
        up.has(
          [Math.floor((x + Math.cos(look) * sight) / CELL), Math.floor((y + Math.sin(look) * sight) / CELL)].join(),
        )
      )
        sight += 32;
      ahead += sight;
      steps += 1;
      for (let a = -4; a <= 4; a++)
        for (let b = -4; b <= 4; b++) {
          const at: [number, number] = [Math.floor(x / CELL) + a, Math.floor(y / CELL) + b];
          if (far(at) < 400) assert.ok(up.has(at.join()), `nothing stands ${Math.round(far(at))} m away`);
        }
    }
  assert.ok(ahead / steps > 950, `full blocks end ${Math.round(ahead / steps)} m ahead`);
  assert.ok((built / walked) * 1000 < 150, `${Math.round((built / walked) * 1000)} blocks built a kilometre`);
});
test("a fast plane flies over the far city; low or slow it gets the real blocks", () => {
  assert.ok(passing(470, 1000));
  assert.ok(passing(305, 130));
  assert.ok(!passing(305, 8));
  assert.ok(!passing(120, 1000));
  assert.ok(passing(60, 60, "handheld"));
  assert.ok(!passing(30, 60, "handheld"));
  assert.ok(!passing(60, 8, "handheld"));
});
test("a plane never hangs in the air for a missing block, unless it comes in slowly to land", () => {
  assert.ok(borrows(305, 5));
  assert.ok(borrows(80, 60));
  assert.ok(!borrows(78, 5));
});

test("whoever stands still gets every block once, wherever he stands and at every level of detail", () => {
  for (const [{ reach, forget, blocks: most }, apart] of [
    [levels.least, 30],
    [levels.low, 30],
    [levels.medium, 90],
    [levels.high, 130],
  ] as const)
    for (let x = 4; x < CELL; x += apart)
      for (let y = 4; y < CELL; y += apart) {
        const near = new Set(cellsWithin(x, y, 250, CELL).map(String)),
          wide = Math.ceil(forget / CELL) + 1,
          cells = new Map<string, { far: number; value: number }>();
        for (let i = -wide; i <= wide; i += 1)
          for (let j = -wide; j <= wide; j += 1) {
            const key = `${i},${j}`,
              u = (i + 0.5) * CELL,
              v = (j + 0.5) * CELL,
              far = Math.hypot(u - x, v - y),
              value = near.has(key) ? far : worth(u, v, { x, y, vx: 0, vy: 0, look: 2 }, null, reach, forget, true);
            if (value < Infinity) cells.set(key, { far, value });
          }
        const order = [...cells.keys()].sort((a, b) => cells.get(a)!.value - cells.get(b)!.value),
          law = { away: (k: string) => cells.get(k)!.far, need: (k: string) => near.has(k), forget, most, gap: CELL },
          up = new Set<string>(),
          coming: string[] = [],
          built = new Map<string, number>();
        for (let turn = 0; turn < 450; turn += 1) {
          while (coming.length < 5) {
            const all = [...up, ...coming],
              next = order.find((k) => !up.has(k) && !coming.includes(k) && takes(law, all, k));
            if (!next) break;
            coming.push(next);
            built.set(next, (built.get(next) ?? 0) + 1);
          }
          if (!coming.length) break;
          up.add(coming.shift()!);
          for (const k of drops(law, [...up])) up.delete(k);
        }
        assert.equal(coming.length, 0, `${most} blocks at ${x},${y}: it never ends`);
        assert.ok(
          Math.max(...built.values()) <= 2,
          `${most} blocks at ${x},${y}: one is built ${Math.max(...built.values())} times`,
        );
        for (const k of near) assert.ok(up.has(k), `${k} is missing at ${x},${y}`);
      }
});
test("in the smallest city a flight in circles or straight ahead builds hardly a block twice and leaves no hole", () => {
  const { reach, forget, blocks: most } = levels.least;
  assert.ok(reach < 250, "it looks ahead again, so this test must too");
  for (const [speed, radius, times] of [
    [5, 30, 1],
    [20, 60, 2],
    [30, 1e6, 1],
  ]) {
    const up = new Set<string>(),
      coming: { k: string; at: number }[] = [],
      built = new Map<string, number>();
    for (let t = 0; t < 90; t += 0.05) {
      const a = (t * speed) / radius,
        x = 60 + radius * Math.cos(a) - radius,
        y = 60 + radius * Math.sin(a),
        far = (k: string) => {
          const [i, j] = k.split(",").map(Number);
          return Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - y);
        };
      const need = cellsWithin(x, y, 250, CELL).map(String),
        kept = new Set(cellsWithin(x, y, 250 + limits.keepWider, CELL).map(String)),
        law = { away: far, need: (k: string) => need.includes(k), forget, most, gap: CELL };
      while (coming.length && coming[0].at <= t) up.add(coming.shift()!.k);
      for (const k of drops({ ...law, need: (o: string) => kept.has(o) }, [...up])) up.delete(k);
      const next = coming.length < 5 && need.find((k) => !up.has(k) && !coming.some((c) => c.k === k));
      if (next) {
        coming.push({ k: next, at: t + 0.45 });
        built.set(next, (built.get(next) ?? 0) + 1);
      }
      if (t > 15)
        for (const [i, j] of cellsWithin(x, y, 150, CELL)) assert.ok(up.has(`${i},${j}`), `a hole at ${speed} m/s`);
      assert.ok(up.size <= most + 8, `${up.size} blocks stand`);
    }
    assert.ok(
      Math.max(...built.values()) <= times,
      `at ${speed} m/s one block is built ${Math.max(...built.values())} times`,
    );
  }
});
