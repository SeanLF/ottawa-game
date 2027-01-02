import assert from "node:assert/strict";
import { test } from "node:test";
import { barriers } from "../../ground/underground/barriers.ts";
import { within } from "../passages/passage-openings.ts";
import { doorsOf, placed } from "./blueprint.ts";
import { bodyOf, canopyOf } from "./canopies.ts";
import { HALLS } from "./halls.ts";
import type { Point } from "./plan.ts";

const BODY = 0.42,
  STEP = 0.1;
for (const h of HALLS) {
  const roof = canopyOf(h);
  if (!roof || !h.canopy) continue;
  const { page } = placed(h),
    walls = barriers(roof.walls),
    {
      eaves: [x0, y0, x1, y1],
      body: [a0, b0, a1, b1],
    } = h.canopy;
  const free = (p: Point): boolean => {
    const [x, y] = page(p);
    return (
      within(roof.open, x, y) &&
      Array.from({ length: walls.length / 8 }, (_, k) => walls.slice(k * 8, k * 8 + 8)).every(
        ([ax, ay, bx, by, , high, low]) => {
          if (low > h.street + 1 || low + high < h.street) return true;
          const dx = bx - ax,
            dy = by - ay,
            u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          return Math.hypot(x - ax - dx * u, y - ay - dy * u) > BODY;
        },
      )
    );
  };
  const walks = (line: readonly Point[]): boolean =>
    line.slice(1).every(([bx, by], k) => {
      const [ax, ay] = line[k],
        n = Math.ceil(Math.hypot(bx - ax, by - ay) / STEP);
      return Array.from({ length: n + 1 }, (_, j): Point => [ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]).every(
        free,
      );
    });
  test(`${h.name}: he walks round it under its roof, and from the street to every door`, () => {
    const [l, f, r, b] = [(x0 + a0) / 2, (y0 + b0) / 2, (x1 + a1) / 2, (y1 + b1) / 2];
    assert.ok(
      walks([
        [l, f],
        [r, f],
        [r, b],
        [l, b],
        [l, f],
      ]),
      "not all the way round",
    );
    for (const {
      at: [x, y],
      turn,
      to,
    } of doorsOf(h)) {
      const a = (turn * Math.PI) / 180,
        on = (far: number): Point => [x + Math.cos(a) * far, y + Math.sin(a) * far],
        out = (turn % 180 ? Math.min(y - y0, y1 - y) : Math.min(x - x0, x1 - x)) + 0.8;
      assert.ok(walks([on(-out), on(-0.1)]), `no way to the door to ${to}`);
    }
  });
  test(`${h.name}: its real walls hold him everywhere but at the doors`, () => {
    const ring = bodyOf(h);
    for (const [k, [ax, ay]] of ring.entries()) {
      const [bx, by] = ring[(k + 1) % ring.length];
      for (const u of [0.04, 0.96]) assert.ok(!free([ax + (bx - ax) * u, ay + (by - ay) * u]), `open at ${ax}, ${ay}`);
    }
  });
}
