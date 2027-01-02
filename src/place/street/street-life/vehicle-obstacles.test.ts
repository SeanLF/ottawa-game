import assert from "node:assert/strict";
import { test } from "node:test";
import { barred } from "./vehicle-obstacles.ts";

test("a school bus with its stop sign out shuts the lanes on its left at both its ends, and nothing on the side of the curb", () => {
  for (const face of [0, 1.1, -2.4]) {
    const posts = barred({ x: 5, y: -3 }, { face, front: 4.5, rear: -4.7, wide: 2.7, halts: 8 }).map(({ x, y, r }) => ({
      along: (x - 5) * Math.cos(face) + (y + 3) * Math.sin(face),
      left: (y + 3) * Math.cos(face) - (x - 5) * Math.sin(face),
      r,
    }));
    for (const end of [4.5, -4.7]) {
      const row = posts.filter((p) => Math.abs(p.along - end) < 1e-9).sort((a, b) => a.left - b.left);
      assert.ok(row[0].left - row[0].r > 1.3 && row.at(-1)!.left + row.at(-1)!.r > 9, "from its side to the far lane");
      row.slice(1).forEach((p, k) => {
        assert.ok(p.left - p.r <= row[k].left + row[k].r + 1e-9, "no gap that a car fits through");
      });
    }
  }
});
