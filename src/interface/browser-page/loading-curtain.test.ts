import assert from "node:assert/strict";
import { test } from "node:test";
import {
  awaited,
  cellsWithin,
  closed,
  LAST,
  LATEST,
  REHEARSAL,
  readyAt,
  STEADY,
  step,
  withNeighbours,
} from "./loading-curtain.ts";

const parts = (done: number) => [
  { name: "streets", done, all: 4 },
  { name: "people", done: 1, all: 1 },
];
test("the city stays covered while something near him is missing, and says what", () => {
  const c = step(closed(0), 9000, 50, parts(3));
  assert.equal(c.phase, "work");
  assert.deepEqual(c.missing, ["streets 3/4"]);
  assert.equal(c.share, 0.8);
});
test("it opens only after a few smooth frames were drawn behind the cover", () => {
  let c = step(closed(0), 5000, 50, parts(4));
  assert.equal(c.phase, "rehearse");
  c = step(c, 5300, 300, parts(4));
  for (let k = 1; k < STEADY; k += 1) {
    c = step(c, 5300 + k * 17, 17, parts(4));
    assert.equal(c.phase, "rehearse");
  }
  assert.equal(step(c, 5400, 17, parts(4)).phase, "open");
});
test("a machine that never gets smooth, or a part that hangs, opens it all the same", () => {
  const slow = step(closed(0), 5000, 90, parts(4));
  assert.equal(step(slow, 5001 + REHEARSAL, 90, parts(4)).phase, "open");
  let c = closed(0),
    opened = 0;
  for (let now = 0; now < 60_000 && !opened; now += 50) {
    c = step(c, now, 50, parts(2));
    if (c.phase === "open") opened = now;
  }
  assert.ok(opened > 0 && opened <= LATEST + 50, String(opened));
  assert.deepEqual(c.missing, ["streets 2/4"]);
});
test("while houses still arrive the city stays covered longer, but not for ever", () => {
  const opens = (every: number): number => {
    let c = closed(0);
    for (let now = 0; now < 90_000; now += 50) {
      c = step(c, now, 50, [{ name: "houses", done: Math.floor(now / every), all: 1000 }]);
      if (c.phase === "open") return now;
    }
    return Infinity;
  };
  assert.ok(opens(2000) > LATEST + 5000 && opens(2000) <= LAST + 50, String(opens(2000)));
  assert.ok(opens(30_000) <= LATEST + 50, String(opens(30_000)));
});
test("the bar never goes back when more parts are found", () => {
  const c = step(closed(0), 100, 50, parts(4));
  assert.equal(step({ ...c, phase: "work" }, 200, 50, [...parts(4), { name: "shaders", done: 0, all: 20 }]).share, 1);
});
test("every cell that begins within 250 m is asked for, the one he stands in first", () => {
  const cells = cellsWithin(10, 8, 250, 128);
  assert.deepEqual(cells[0], [0, 0]);
  assert.ok(cells.some(([i, j]) => i === -2 && j === 0) && cells.some(([i, j]) => i === 2 && j === 0));
  assert.ok(!cells.some(([i]) => i === -3 || i === 3));
});
test("the cells around the near ones are asked for as well, each once and after the near ones", () => {
  const near = cellsWithin(10, 8, 250, 128),
    all = withNeighbours(near),
    names = all.map(String);
  assert.deepEqual(all.slice(0, near.length), near);
  assert.equal(new Set(names).size, names.length);
  for (const [i, j] of near)
    for (const [a, b] of [
      [-1, -1],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      assert.ok(names.includes(`${i + a},${j + b}`));
});

test("a reader cannot leave the cover while the street they will enter is missing", () => {
  const waiting = [{ name: "street underfoot", done: 0, all: 1, essential: true }];
  const covered = step(closed(0), LAST + 1, 17, waiting);
  assert.equal(covered.phase, "work");
  const rehearsing = { ...covered, phase: "rehearse" as const };
  assert.equal(step(rehearsing, LAST + REHEARSAL, 17, waiting).phase, "rehearse");
  assert.equal(step(rehearsing, LAST + REHEARSAL, 17, [{ ...waiting[0], done: 1 }]).phase, "open");
});

test("shaders hold the cover for as long as they are being built, and let go when nothing is built any more", () => {
  const opens = (all: number, until: number): number => {
    let c = closed(0);
    for (let now = 0; now < 300_000; now += 50) {
      const done = Math.min(all, Math.floor(Math.min(now, until) / 600));
      c = step(c, now, 17, [{ name: "shaders", done, all, growing: true }]);
      if (c.phase === "open") return now;
    }
    return Infinity;
  };
  const whole = opens(150, Infinity);
  assert.ok(whole >= 90_000 && whole < 91_000, String(whole));
  const stuck = opens(150, 60_000);
  assert.ok(stuck > 60_000 + 10_000 && stuck < 60_000 + 20_000, String(stuck));
});

test("a trip is ready when every sourced cell around it is built or has failed", () => {
  const cells: [number, number][] = [
      [0, 0],
      [1, 0],
    ],
    sourced = (i: number, j: number) => i === 0 || j === 0,
    failed = (i: number, j: number) => i === 1,
    ready = (i: number, j: number) => (i === 0 ? 1 : 0);
  assert.equal(readyAt(cells, sourced, failed, ready), true);
  assert.equal(
    readyAt(cells, sourced, () => false, ready),
    false,
  );
  assert.equal(
    readyAt(
      cells,
      () => false,
      () => false,
      () => 0,
    ),
    true,
  );
  assert.equal(
    readyAt(cells, sourced, failed, () => 0),
    false,
  );
});

test("the curtain waits for the systems that are held, and for the hall only when he is in one", () => {
  const systems: [string, boolean][] = [
      ["crowd", false],
      ["mall", true],
      ["band", false],
    ],
    held = new Set(["crowd"]),
    names = (indoors: boolean, elsewhere: boolean) => awaited(systems, held, indoors, elsewhere).map((p) => p.name);
  assert.deepEqual(names(false, false), ["crowd"]);
  assert.deepEqual(names(true, false), ["crowd", "mall"]);
  assert.deepEqual(names(true, true), ["crowd"]);
  assert.deepEqual(awaited(systems, held, true, false)[1], { name: "mall", all: 1, done: 1, essential: true });
});
