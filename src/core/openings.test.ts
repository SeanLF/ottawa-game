import assert from "node:assert/strict";
import { test } from "node:test";
import { openingOf, openingsOn, type WallOpening } from "./openings.ts";

test("a premise opening lies on its wall from the edge to the edge and reaches the board", () => {
  const p = {
    line: [10, 0, 20, 0] as [number, number, number, number],
    at: [15, 0] as [number, number],
    half: 2,
    street: 70,
    head: 3.1,
  };
  assert.deepEqual(openingOf(p), { from: 2.88, to: 7.12, top: 73.1 });
});
test("openings are read on the wall they belong to, also when the wall runs the other way", () => {
  const o: WallOpening = { line: [0, 0, 10, 0], from: 2, to: 5, top: 73 };
  assert.deepEqual(openingsOn([0, 0, 10, 0], [o]), [{ from: 2, to: 5, top: 73 }]);
  assert.deepEqual(openingsOn([10, 0, 0, 0], [o]), [{ from: 5, to: 8, top: 73 }]);
  assert.deepEqual(openingsOn([0, 2, 10, 2], [o]), []);
});

import { usual } from "../buildings/signboard.ts";
import { fittings } from "../houses/bare.ts";
import { doorOf, MARGIN } from "./openings.ts";
import { premisesOf, paged } from "../inside/premises.ts";

test("at a corner openings, pipes and signs keep half their width and a margin clear, and doors match inside and outside", () => {
  const box: [number, number][][] = [
    [
      [0, 0],
      [12, 0],
      [12, 10],
      [0, 10],
    ],
  ];
  const sides = box[0].map((a, k) => ({ a, b: box[0][(k + 1) % 4] }));
  const fronts = [
    [0, 0, 5, 0, 0, 10, "corner a", "restaurant"],
    [12, 0, 12, 5, 0, 10, "corner b", "restaurant"],
  ] as const;
  const owned = premisesOf({
    fronts,
    houses: [{ own: 1, sides }],
    ground: () => 0,
    shut: () => false,
  });
  let done = owned.next();
  while (!done.done) done = owned.next();
  const found = done.value;
  assert.ok(found.length >= 2);
  for (const p of found) {
    const [ax, ay, bx, by] = p.line,
      m = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / m,
      uy = (by - ay) / m,
      op = openingOf({ line: p.line, at: p.at, half: p.half, street: p.street, head: p.head }),
      half = (op.to - op.from) / 2,
      mid = (op.from + op.to) / 2;
    assert.ok(mid - half >= MARGIN - 1e-6, `${p.id} opening start`);
    assert.ok(m - (mid + half) >= MARGIN - 1e-6, `${p.id} opening end`);
    for (const f of fittings({ u0: 0, u1: m, low: 0, high: 6, made: "concrete", seed: 4 })) {
      if (f.kind !== "pipe") continue;
      assert.ok(f.u - f.wide / 2 >= MARGIN - 1e-6, `${p.id} pipe start`);
      assert.ok(m - (f.u + f.wide / 2) >= MARGIN - 1e-6, `${p.id} pipe end`);
    }
    const board = usual([ax, ay, bx, by], 0, 10),
      u0 = (board.ax - ax) * ux + (board.ay - ay) * uy,
      u1 = (board.bx - ax) * ux + (board.by - ay) * uy,
      lo = Math.min(u0, u1),
      hi = Math.max(u0, u1);
    assert.ok(lo >= MARGIN - 1e-6 && m - hi >= MARGIN - 1e-6, `${p.id} sign`);
    const door = doorOf(op),
      outside = [ax + ux * door.at, ay + uy * door.at],
      inside = paged(p, 0, 0);
    assert.ok(Math.hypot(outside[0] - inside[0], outside[1] - inside[1]) < 1e-6, `${p.id} door`);
  }
});
