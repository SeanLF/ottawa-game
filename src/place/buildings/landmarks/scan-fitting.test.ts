import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import test from "node:test";
import { atEaves, levelled, openEdges } from "./scan-fitting.ts";

test("parts tagged too high become the highest scan above the ground plus one, and their eaves stay", () => {
  const parts = [
    { height: 55, rise: 23, measured: [33.5, 38.5, 45.5] },
    { height: 55, rise: 14, measured: [45.2, 46.3, 48.1] },
    { height: 55, rise: 23, measured: [38.7, 46.5, 49.0] },
    { height: 55, rise: 23, measured: [43.1, 45.1, 48.2] },
  ];
  const out = levelled(parts);
  assert.deepEqual(
    out.map((p) => [p.height, p.rise]),
    [
      [50, 18],
      [50, 9],
      [50, 18],
      [50, 18],
    ],
  );
  out.forEach((p, k) => assert.equal((p.height ?? 0) - (p.rise ?? 0), parts[k].height - parts[k].rise));
  assert.equal(parts[0].height, 55);
});

test("levelling never raises a part and never shrinks a rise below one", () => {
  const out = levelled([
    { height: 41, rise: 9, measured: [34, 38, 44.7] },
    { height: 50, rise: 2, measured: [38, 39, 40] },
    { height: 30, rise: 5, measured: [28, 29, 31] },
  ]);
  assert.deepEqual(
    out.map((p) => [p.height, p.rise]),
    [
      [41, 9],
      [41, 1],
      [30, 5],
    ],
  );
});

test("a height drawn by hand stays, because its part was never scanned", () => {
  const drawn = [
    { height: 21, measured: [0, 0, 0], drawn: true },
    { height: 55, rise: 23, measured: [40, 41, 42] },
  ];
  assert.deepEqual(
    levelled(drawn).map((p) => p.height),
    [21, 43],
  );
});

test("different tagged heights are levelled as separate groups", () => {
  const out = levelled([
    { height: 55, rise: 23, measured: [40, 41, 42] },
    { height: 44, rise: 12, measured: [30, 31, 43] },
  ]);
  assert.deepEqual(
    out.map((p) => [p.height, p.rise]),
    [
      [43, 11],
      [44, 12],
    ],
  );
});

test("a single slope is stone up to the eaves and roof above them, and gables stay stone", () => {
  const part = { shape: "skillion", height: 50, rise: 18 },
    face = (a: number, b: number, down = 0) => ({ a: [0, 0, a], b: [9, 0, b], down: [down, down] }),
    back = atEaves(part, face(50, 50)),
    side = atEaves(part, face(32, 50));
  assert.deepEqual([back.stone?.a[2], back.stone?.b[2], back.stone?.down], [32, 32, [0, 0]]);
  assert.deepEqual([back.roof?.a[2], back.roof?.b[2], back.roof?.down], [50, 50, [32, 32]]);
  assert.deepEqual([side.stone?.b[2], side.roof?.a[2], side.roof?.b[2]], [32, 32, 50]);
  assert.equal(atEaves(part, face(32, 32)).roof, null);
  assert.equal(atEaves(part, face(50, 50, 41)).stone, null);
  assert.equal(atEaves({ ...part, shape: "gabled" }, face(50, 50)).roof, null);
});

test("open edges between touching parts are counted", () => {
  const square = (x: number) => ({
      ring: [
        [x, 0],
        [x + 10, 0],
        [x + 10, 10],
        [x, 10],
      ],
      holes: [],
    }),
    joined = [square(0), square(10)],
    apart = [square(0), square(10.3)];
  assert.equal(openEdges(joined), 0);
  assert.ok(openEdges(apart) > 0);
  assert.equal(openEdges([square(0)]), 0);
});

test("holes audit: open edges between touching parts in each building", () => {
  const file = path.join(
    process.env.OTTAWA_WORKSHOP ?? path.join(homedir(), "Developer/ottawa-workshop"),
    "grow/cache/parts/parts.json",
  );
  if (!existsSync(file)) return;
  const all = JSON.parse(readFileSync(file, "utf8")) as { own: number; name?: string; parts: never[] }[];
  for (const b of all) console.log(`audit ${b.own} ${b.name ?? ""}: ${openEdges(b.parts)} open edges`);
});
