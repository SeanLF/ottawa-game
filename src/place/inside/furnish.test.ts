import assert from "node:assert/strict";
import { test } from "node:test";
import { fill, type Piece } from "./furnish.ts";
import { on, type Room } from "./plan.ts";

const piece = (id: string, size: Piece["size"], against: Piece["against"]): Piece => ({
  id,
  file: "",
  size,
  against,
  for: ["clothes"],
});
const pieces = [
  piece("shelf", [1.2, 2.2, 0.4], "wall"),
  piece("rail", [1.4, 1.5, 0.6], "middle"),
  piece("till", [1.7, 1.3, 0.7], "middle"),
  piece("doll", [0.6, 1.8, 0.5], "front"),
];
const room: Room = {
  name: "Shop",
  kind: "clothes",
  group: "clothes",
  area: 180,
  at: [6, 7],
  floor: [
    {
      outer: [
        [0, 0],
        [12, 0],
        [12, 15],
        [0, 15],
      ],
      holes: [],
    },
  ],
  solid: [
    [0, 0.1, 0, 15],
    [0, 15, 12, 15],
    [12, 15, 12, 0.1],
  ],
  glass: [
    [0, 0, 4.5, 0],
    [7.5, 0, 12, 0],
  ],
  front: [[0, 0, 12, 0]],
  door: [4.5, 0, 7.5, 0],
  shut: false,
};
test("a shop is full, you can get in, and nothing stands in anything else", () => {
  for (let seed = 1; seed < 40; seed += 1) {
    const puts = fill(room, 0, pieces, seed);
    assert.ok(puts.length > 14, `seed ${seed}: only ${puts.length} things`);
    assert.ok(
      puts.filter((p) => p.id === "till").length === 1,
      `seed ${seed}: ${puts.filter((p) => p.id === "till").length} tills`,
    );
    for (const p of puts) {
      assert.ok(on(room.floor, p.x, p.y), `${p.id} stands outside`);
      assert.ok(Math.hypot(p.x - 6, p.y) > 1.8, `seed ${seed}: ${p.id} blocks the door`);
      for (const q of puts)
        if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 0.55, `seed ${seed}: ${p.id} in ${q.id}`);
    }
  }
});
