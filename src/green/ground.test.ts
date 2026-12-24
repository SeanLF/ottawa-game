import assert from "node:assert/strict";
import { test } from "node:test";
import { across, drawnAt, lean, seat, steep } from "./ground.ts";

const n = 65, grid = (f: (x: number, y: number) => number) => ({ n, ground: Float32Array.from({ length: n * n }, (_, k) => f((k % n) * 2, Math.floor(k / n) * 2)) });
const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;

test("height is read from the triangle that is drawn, not from a smooth surface", () => {
  const twist = grid((x, y) => (x === 2 && y === 2 ? 4 : 0));
  assert.equal(drawnAt(twist, 0.9, 0.9), 0);
  assert.equal(drawnAt(twist, 1.5, 1.5), 2);
});
test("on an even slope a plant leans with the ground and does not sink", () => {
  const s = seat(grid((x, y) => 0.5 * x - 0.25 * y), 40.3, 51.7, 1.1);
  assert.ok(Math.abs(s.gx - 0.5) < 1e-4 && Math.abs(s.gy + 0.25) < 1e-4 && Math.abs(s.z - (0.5 * 40.3 - 0.25 * 51.7)) < 1e-4);
});
test("on rough ground no edge of a plant hangs in the air", () => {
  const r = lots(7), rough = grid(() => r() * 3);
  for (let k = 0; k < 2000; k += 1) {
    const u = 4 + r() * 120, v = 4 + r() * 120, reach = 0.3 + r() * 1.2, s = seat(rough, u, v, reach);
    for (const [x, y] of [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]]) assert.ok(s.z + s.gx * x + s.gy * y <= drawnAt(rough, u + x, v + y) + 1e-4);
  }
});
test("ground over 35 degrees is too steep", () => {
  assert.equal(steep({ z: 0, gx: 0.6, gy: 0.3 }), false);
  assert.equal(steep({ z: 0, gx: 0.6, gy: 0.4 }), true);
});
test("turn and lean survive one 32 bit float", () => {
  const r = lots(3);
  for (let k = 0; k < 2000; k += 1) {
    const turn = (r() - 0.5) * 12, gx = r() * 2 - 1, gy = r() * 2 - 1, c = Math.fround(lean(turn, gx, gy)), b = Math.floor(c / 256), back = ((c % 256) / 256) * Math.PI * 2;
    assert.ok(Math.cos(back - turn) > 0.9998 && Math.abs((b % 256) / 127 - 1 - gx) < 0.0041 && Math.abs(Math.floor(b / 256) / 127 - 1 - gy) < 0.0041);
  }
});

test("a climber four metres wide keeps off a shop sign, also at its ends", () => {
  const covers = across([[60, 40, 66, 40, 70, 73, "Grill"]]);
  assert.deepEqual([63, 67.5, 70].map((x) => covers(x, 40.2, 4)), [true, true, false]);
  assert.equal(across([])(63, 40, 4), false);
});
