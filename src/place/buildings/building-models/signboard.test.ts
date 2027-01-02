import assert from "node:assert/strict";
import { test } from "node:test";
import { crowned, front } from "../houses/facade.ts";
import { face, rows } from "../houses/house-schema.ts";
import { sink } from "../houses/mesh-builder.ts";
import { told } from "../houses/taught-houses.ts";
import premises from "../interiors/premises.json" with { type: "json" };
import styles from "./shop-signs.json" with { type: "json" };
import { type Board, contrast, hung, inkOn, lettered, MARGIN, type Tint, usual } from "./signboard.ts";

const board = (more: Partial<Board> = {}): Board => ({
  ax: 0,
  ay: 0,
  bx: 12,
  by: 0,
  low: 73,
  high: 73.7,
  out: 0.08,
  tint: null,
  ...more,
});

test("no letter crosses the edge of its board, on every photographed front and on the usual one", () => {
  const boards: Board[] = [usual([0, 0, 6, 0], 70, 9), usual([0, 0, 3, 0], 70, 3)];
  for (const { faces } of rows.parse(told))
    for (const f of faces)
      for (const long of [5, 11, 24]) {
        const s = sink(),
          stand = {
            u0: 0,
            u1: long,
            ground: 0.3,
            top: 9,
            seed: 2,
            room: 12,
            corners: [true, true] as const,
            fine: true,
            rooms: [],
          };
        front(s, { ax: 0, ay: 0, dx: 1, dy: 0, base: 70, long, top: 9 }, face.parse(f), stand);
        boards.push(...s.boards);
        for (const b of s.boards)
          for (let k = 0; k < s.solid.index.length; k += 3) {
            const [xs, ys, outs] = [0, 1, 2].map((n) => [0, 1, 2].map((q) => s.solid.at[s.solid.index[k + q] * 3 + n])),
              out = Math.min(...outs);
            if (out < b.out + 0.02 || Math.max(...xs) - Math.min(...xs) < 1.5) continue;
            assert.ok(
              Math.max(...ys) <= b.low + 0.02 ||
                Math.min(...ys) >= b.high - 0.02 ||
                Math.max(...xs) < b.ax + 0.1 ||
                Math.min(...xs) > b.bx - 0.1 ||
                f.porch ||
                f.floors.some((r) => r.out || r.balcony) ||
                f.bays,
              `something ${ys.map((y) => y.toFixed(2))} hangs before the name ${b.low.toFixed(2)} to ${b.high.toFixed(2)}`,
            );
          }
      }
  assert.ok(boards.length > 300);
  for (const b of boards)
    for (const wide of [40, 180, 500])
      for (const tall of [28, 38, 56]) {
        const room = b.high - b.low,
          long = b.bx - b.ax,
          l = lettered(long, room, { wide, tall });
        assert.ok(room > 0.38, `a board of ${room} m`);
        assert.ok(
          l.tall <= room * (1 - 2 * MARGIN) + 1e-9 && l.wide <= long && Math.abs(l.wide / l.tall - wide / tall) < 1e-6,
        );
      }
});
test("names share a board in the order of their shops, and a name without a board says so", () => {
  const names = [
      [7, 0, 11, 0],
      [1, 0, 6, 0],
      [1, 9, 6, 9],
      [11, 0, 7, 0],
    ] as const,
    [b, a, none, back] = hung(names, [board()]);
  assert.deepEqual([a?.ax, a?.bx, b?.ax, b?.bx], [0, 6, 6, 12]);
  assert.deepEqual([none, back], [null, null]);
});
test("letters can be read on any board", () => {
  const shades: Tint[] = [0, 0.03, 0.1, 0.18, 0.3, 0.6, 0.9].flatMap((v): Tint[] => [
    [v, v, v],
    [v, v * 0.2, v * 0.1],
    [v * 0.1, v * 0.4, v],
  ]);
  for (const b of shades)
    for (const s of styles)
      assert.ok(
        contrast(b, inkOn(b, s.ink as unknown as Tint)) >= 2.9,
        `${b} ${contrast(b, inkOn(b, s.ink as unknown as Tint))}`,
      );
  const green: Tint = [0.01, 0.2, 0.01],
    ink = inkOn(green, [0.1, 0.06, 0.035]);
  assert.ok(ink[1] > 0.9, "white on a green board");
});

test("a board hangs above the door and is never hidden by the cornice, however low the building", () => {
  for (const top of [2.6, 3, 3.3, 3.8, 4.5, 9]) {
    const { low, high, out } = usual([0, 0, 6, 0], 70, top);
    assert.ok(low - 70 >= premises.door.high + 0.07, `the door is higher than the board at ${top}`);
    assert.ok(high <= 70 + top - 0.9 || out >= 0.5, `the cornice hides the board at ${top}`);
  }
});

test("on a low shop the cornice makes room, so that the name has a board above the door", () => {
  for (const row of rows.parse(told))
    for (const f of row.faces) {
      const whole = face.parse(f);
      if (!whole.cornice || !whole.ground.units.some((u) => u.kind === "shop") || whole.porch) continue;
      for (const height of [3.7, 4.2, 5]) {
        const { cornice, ground } = crowned(whole, height);
        if (!cornice) continue;
        const under = height - cornice.rise - cornice.tall;
        if (cornice.rise > 0.4) continue;
        assert.ok(
          under >= Math.min(ground.tall, premises.door.high + 0.6),
          `${under} m under the cornice of ${height} m`,
        );
      }
    }
});
