import assert from "node:assert/strict";
import { test } from "node:test";
import { within } from "../through/open.ts";
import { barriers } from "../under/barriers.ts";
import { placed } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import type { Point } from "./plan.ts";
import { porchOf } from "./porches.ts";

const BODY = 0.3,
  STEP = 0.1;
for (const h of HALLS) {
  const porch = porchOf(h);
  if (!porch || !h.under) continue;
  const { page } = placed(h),
    walls = barriers(porch.walls),
    { piers, rim } = h.under,
    front = Math.min(...rim.map(([, y]) => y));
  /** Whether he can stand there: on ground that is no house, and with room beside every wall. */
  const free = (p: Point): boolean => {
    const [x, y] = page(p);
    return (
      within(porch.open, x, y) &&
      Array.from({ length: walls.length / 8 }, (_, k) => walls.slice(k * 8, k * 8 + 8)).every(
        ([ax, ay, bx, by, , high, low]) => {
          if (low > h.street + 1 || low + high < h.street) return true;
          const dx = bx - ax,
            dy = by - ay,
            u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
          return Math.hypot(x - ax - dx * u, y - ay - dy * u) > BODY;
        },
      )
    );
  };
  const walks = ([ax, ay]: Point, [bx, by]: Point): boolean => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / STEP);
    return Array.from({ length: n + 1 }, (_, k): Point => [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]).every(
      free,
    );
  };
  test(`${h.name}: every arch of the porch leads to the door, and the pillars between them hold him`, () => {
    const row = piers.filter((b) => b[1] === front).toSorted((a, b) => a[0] - b[0]),
      arches = row
        .slice(1)
        .map((b, k): Point => [row[k][2], b[0]])
        .filter(([a, b]) => b - a > 2);
    assert.ok(arches.length > 1);
    for (const [a, b] of arches)
      for (const x of [a + BODY + 0.05, (a + b) / 2, b - BODY - 0.05])
        assert.ok(walks([x, front - 1], [x, -8]) && walks([x, -8], [0, -8]), `the arch at ${x}`);
    assert.ok(walks([0, -8], [0, -0.4]), "the door");
    for (const [x0, y0, x1, y1] of piers) {
      const x = (x0 + x1) / 2;
      assert.ok(!walks([x, y0 - 0.9], [x, y1 + 0.9]), `the pillar at ${x}`);
    }
  });
}
