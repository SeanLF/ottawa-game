import assert from "node:assert/strict";
import { test } from "node:test";
import { type Blueprint, sidesOf } from "./blueprint.ts";
import { type Dome, domed } from "./domed-ceiling.ts";
import { lancet, onArches, pointed } from "./gothic.ts";
import { HALLS } from "./halls.ts";
import { type Nave, vaulted } from "./nave.ts";
import { cornersAt, type Fan, fanned } from "./rotunda.ts";

type Room = Blueprint["rooms"][number];
const rooms = HALLS.flatMap((h) => h.rooms),
  of = <K extends Room["ceiling"]["kind"]>(kind: K): (Room & { ceiling: Extract<Room["ceiling"], { kind: K }> })[] =>
    rooms.filter((r): r is Room & { ceiling: Extract<Room["ceiling"], { kind: K }> } => r.ceiling.kind === kind);

test("a room with many sides is closed, and each side is equally far from its middle", () => {
  for (const r of rooms.filter((one) => one.sides !== 4)) {
    const sides = sidesOf(r),
      mid = [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2];
    assert.equal(sides.length, r.sides);
    sides.forEach(([ax, ay, bx, by], k) => {
      const [cx, cy] = sides[(k + 1) % sides.length];
      assert.ok(Math.hypot(bx - cx, by - cy) < 1e-9);
      assert.ok(
        Math.abs(Math.hypot((ax + bx) / 2 - mid[0], (ay + by) / 2 - mid[1]) - (r.box[2] - r.box[0]) / 2) < 1e-9,
      );
    });
    assert.ok(
      Math.abs(sides[0][1] - r.box[1]) < 1e-9 && Math.abs(sides[0][3] - r.box[1]) < 1e-9,
      "its first side is the front one",
    );
  }
});
test("a pointed arch is as high as its curve says, and lies the same way on both sides", () => {
  const arch = pointed(3, 1, 0, 2),
    top = Math.max(...arch.map(([, h]) => h));
  assert.ok(Math.abs(top - 2 - Math.sqrt(3)) < 1e-9);
  for (const [s, h] of arch.slice(2)) {
    assert.ok(Math.abs(2 + lancet(s - 3) * Math.sqrt(3) - h) < 1e-9);
    assert.ok(arch.some(([a, b]) => Math.abs(a - 6 + s) < 1e-9 && Math.abs(b - h) < 1e-9));
  }
});
test("between two arches that are close together the wall ends on a shaft, elsewhere it stands on the ground", () => {
  const ground = (gap: number): number =>
    onArches(
      [
        [0, 0],
        [10, 0],
        [10, 6],
        [0, 6],
      ],
      [
        { at: 3, half: 1, straight: 2 },
        { at: 5 + gap, half: 1, straight: 2 },
      ],
    ).filter(([, h]) => h === 0).length;
  assert.equal(ground(0.4), 4);
  assert.equal(ground(2), 6);
});
test("every vault begins at its springing on its supports, and nowhere rises over its crown", () => {
  for (const {
    ceiling: c,
    high,
    box: [x0, y0, x1, y1],
  } of of("nave")) {
    const at = (x: number, s: number): number => vaulted(c as Nave, high, y1 - y0, x, s),
      bay = (y1 - y0) / c.bays;
    for (let b = 0; b < c.bays; b += 1) assert.ok(Math.abs(at(c.half, b * bay) - c.spring) < 1e-6);
    assert.ok(Math.abs(at(0, bay * 1.3) - high) < 1e-9 && c.half < (x1 - x0) / 2 && c.low < c.spring);
  }
  for (const {
    ceiling: c,
    high,
    sides,
    box: [x0, y0, x1, y1],
  } of of("fan")) {
    const mid: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2],
      piers = [mid, ...cornersAt(mid, c.inner, sides)];
    for (const [x, y] of piers) assert.ok(Math.abs(fanned(c as Fan, high, piers, x, y) - c.spring) < 1e-9);
    for (let r = 0; r < c.inner; r += 0.5) assert.ok(fanned(c as Fan, high, piers, mid[0] + r, mid[1]) <= high + 1e-9);
  }
  for (const {
    ceiling: c,
    sides,
    box: [x0, , x1],
  } of of("dome")) {
    const wall = (x1 - x0) / 2,
      at = (r: number, turn: number): number => domed(c as Dome, wall, sides, r, turn);
    assert.ok(
      Math.abs(at(wall, -Math.PI / 2 + Math.PI / sides) - c.spring) < 1e-6 &&
        Math.abs(at(wall, -Math.PI / 2) - c.side) < 1e-6 &&
        Math.abs(at(c.ring, 0.3) - c.rim) < 1e-9,
    );
  }
});
