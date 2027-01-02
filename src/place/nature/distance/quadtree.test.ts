import assert from "node:assert/strict";
import { test } from "node:test";
import { dice } from "../../../base/core/hash-noise.ts";
import rules from "../../../base/drawing/screen-size-limits.json" with { type: "json" };
import { shareOf } from "../../../base/drawing/screen-size-limits.ts";
import { CELL, covering, type Loaded, WORLD } from "./quadtree.ts";

const FORGET = 1150;
const owners = (nodes: { x: number; y: number; size: number }[]): Map<string, number> => {
  const out = new Map<string, number>();
  for (const n of nodes)
    for (let i = n.x / CELL; i < (n.x + n.size) / CELL; i += 1)
      for (let j = n.y / CELL; j < (n.y + n.size) / CELL; j += 1) out.set(`${i},${j}`, (out.get(`${i},${j}`) ?? 0) + 1);
  return out;
};

test("every spot is drawn by the far city or by a block, never both and never neither, on a wild flight with blocks that come, fail and vanish", () => {
  const roll = dice(41, 0),
    cover = covering(FORGET),
    blocks = new Map<string, Loaded>(),
    eye = { x: 100, y: -300, up: 40 },
    cells = ((2 * WORLD) / CELL) ** 2;
  let now = 0,
    whole = 0,
    mixed = 0;
  for (let frame = 0; frame < 400; frame += 1) {
    now += 0.05;
    eye.x += (roll() - 0.3) * 24;
    eye.y += (roll() - 0.5) * 24;
    if (frame === 250) eye.x -= 2400;
    for (let n = 0; n < 3; n += 1) {
      const i = Math.floor((eye.x + (roll() - 0.5) * 2200) / CELL),
        j = Math.floor((eye.y + (roll() - 0.5) * 2200) / CELL);
      blocks.set(`${i},${j}`, { i, j, ready: roll() > 0.1 });
    }
    const away = (x: number, y: number) => Math.hypot(x - eye.x, y - eye.y);
    for (const [k, b] of blocks)
      if (away((b.i + 0.5) * CELL, (b.j + 0.5) * CELL) > FORGET || roll() < 0.002) blocks.delete(k);
    cover.step(0.05, now, eye, away, blocks.values());
    for (const c of cover.cells.values()) {
      const there = blocks.has(`${c.i},${c.j}`);
      assert.ok(there, "the far city left a hole where no block is");
      if (c.share === 1) whole += 1;
      else if (c.share > 0) mixed += 1;
    }
    if (frame % 20) continue;
    const drawn = owners(cover.nodes(eye));
    let gone = 0;
    for (const c of cover.cells.values()) {
      assert.equal(drawn.get(`${c.i},${c.j}`) ?? 0, c.share === 1 ? 0 : 1);
      if (c.share === 1) gone += 1;
    }
    assert.equal(drawn.size, cells - gone);
    assert.ok([...drawn.values()].every((n) => n === 1));
  }
  assert.ok(whole > 500 && mixed > 100, `${whole} ${mixed}`);
});

test("a block about to be dropped is already behind the far city again", () => {
  const cover = covering(FORGET),
    block = { i: 0, j: 0, ready: true };
  let now = 0,
    x = 64;
  const away = (a: number, b: number) => Math.hypot(a - x, b - 64),
    step = () => {
      now += 0.016;
      cover.step(0.016, now, { x, y: 64, up: 0 }, away, [block]);
    };
  while (now < 4) step();
  assert.equal(cover.share(0, 0), 1);
  while (away(64, 64) < FORGET) {
    x += 110 * 0.016;
    step();
  }
  assert.equal(cover.share(0, 0), 0);
});

test("blocks that stand before the far city arrives are never painted over by it", () => {
  const cover = covering(FORGET),
    near = { i: 0, j: 0, ready: true },
    late = { i: 1, j: 0, ready: true },
    away = (x: number, y: number) => Math.hypot(x, y);
  cover.step(0.016, 0.016, { x: 0, y: 0, up: 0 }, away, [near]);
  assert.equal(cover.share(0, 0), 1);
  cover.step(0.016, 0.032, { x: 0, y: 0, up: 0 }, away, [near, late]);
  assert.ok(cover.share(1, 0) < 0.1, "a block that comes later fades in");
});

test("while the wave runs, a ready block is handed over at once and the wave alone does the timing; a block that is not ready stays with the far city", () => {
  const cover = covering(FORGET),
    eye = { x: 0, y: 0, up: 0 },
    away = (x: number, y: number) => Math.hypot(x, y),
    blocks = [
      { i: 1, j: 0, ready: true },
      { i: 2, j: 0, ready: false },
    ];
  cover.step(0.016, 0.016, eye, away, [], true);
  cover.step(0.016, 0.032, eye, away, blocks, true);
  assert.deepEqual(
    [1, 2].map((i) => cover.share(i, 0)),
    [1, 0],
  );
  assert.equal(cover.hides(200, 50), false);
  const during = owners(cover.nodes(eye));
  for (const i of [1, 2]) assert.equal(during.get(`${i},0`), 1, "the patch stays until the wave has passed");
  cover.step(0.016, 0.048, eye, away, blocks, false);
  assert.equal(cover.hides(200, 50), true, "the houses of a block that stands are not sent a second time");
  assert.equal(cover.hides(300, 50), false);
  const after = owners(cover.nodes(eye));
  assert.equal(after.get("1,0"), undefined, "the wave is over: only the block draws this spot");
  assert.equal(after.get("2,0"), 1);
});

test("the far city comes in larger squares on a phone, still without a gap, and a computer keeps its squares", () => {
  const cover = covering(FORGET),
    eye = { x: 100, y: -300, up: 2 },
    on = (lines: number) => cover.nodes(eye, shareOf(rules.far, lines)),
    computer = on(Number.POSITIVE_INFINITY);
  assert.deepEqual(computer, cover.nodes(eye));
  for (const lines of [257, 343]) {
    const phone = on(lines);
    assert.ok(phone.length < computer.length / 2, `${phone.length} of ${computer.length}`);
    assert.equal(owners(phone).size, ((2 * WORLD) / CELL) ** 2);
    assert.ok([...owners(phone).values()].every((n) => n === 1));
  }
});
