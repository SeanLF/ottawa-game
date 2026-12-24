import { BOARD, CANVAS, IRON, OAK, PAINT } from "./kinds.ts";
import type { Stop } from "./lane.ts";
import rules from "./life.json" with { type: "json" };
import { beam, face, type Heap, ICE, type Spot } from "./sweep.ts";

type Place = (along: number, over: number, high: number) => Spot;
export const facing = (stop: Stop, side: 1 | -1, back: number): { put: Place; from: number } => {
  const from = (side > 0 ? stop.left : stop.right) - back, nx = -stop.uy * side, ny = stop.ux * side;
  return { from, put: (along, over, high) => [stop.x + stop.ux * along + nx * (from + over), stop.y + stop.uy * along + ny * (from + over), stop.level + high] };
};
const stairs = (h: Heap, put: Place) => {
  for (let k = 0; k < 5; k += 1) beam(h, put(-2.2, -k * 0.42, 0.02), put(2.2, -k * 0.42, 0.02), 0.42, 0.78 - k * 0.16, BOARD, -9, ICE);
  for (const s of [-2.45, 2.45]) beam(h, put(s, 0.3, 0.02), put(s, -1.9, 0.02), 0.26, 0.46, OAK, -9, ICE);
};
const bench = (h: Heap, put: Place) => {
  beam(h, put(-1.3, 0, 0.4), put(1.3, 0, 0.4), 0.44, 0.07, BOARD, -9, ICE);
  for (const s of [-1, 1]) beam(h, put(s, -0.18, 0.02), put(s, 0.18, 0.02), 0.14, 0.38, OAK, -9, ICE);
};
const hut = (h: Heap, put: Place, tone: number) => {
  const [long, deep, high] = rules.winter.hut, l = long / 2, d = deep / 2, top = high + 0.85, over = 0.32;
  for (const s of [-1, 1]) beam(h, put(-l, s * d * 0.7, 0), put(l, s * d * 0.7, 0), 0.2, 0.16, OAK, -9, ICE);
  const wall = (a: Spot, b: Spot, low: number, up: number) => { beam(h, [a[0], a[1], a[2] + low], [b[0], b[1], b[2] + low], 0.1, up - low, tone, -9, ICE); };
  wall(put(-l, d, 0.16), put(l, d, 0.16), 0, high - 0.16);
  wall(put(-l, -d, 0.16), put(l, -d, 0.16), 0, 0.9);
  wall(put(-l, -d, 0.16), put(l, -d, 0.16), 1.95, high - 0.16);
  for (const s of [-l, l]) wall(put(s, -d, 0.16), put(s, d, 0.16), 0, high - 0.16);
  for (const s of [-l, -l / 3, l / 3, l]) beam(h, put(s - 0.06, -d, 1.0), put(s + 0.06, -d, 1.0), 0.12, 1.2, OAK, -9, ICE);
  beam(h, put(-l + 0.1, -d - 0.16, 1.02), put(l - 0.1, -d - 0.16, 1.02), 0.42, 0.06, BOARD, -9, ICE);
  beam(h, put(-l + 0.06, 0.2, 0.3), put(l - 0.06, 0.2, 0.3), 0.05, 1.9, IRON, -9, ICE);
  for (const s of [-l, l]) face(h, [put(s, -d, high), put(s, d, high), put(s, 0, top)], [[0, 0], [deep, 0], [d, top - high]], tone, -9, ICE);
  for (const s of [-1, 1]) face(h, [put(-l - over, s * (d + over), high - 0.28), put(l + over, s * (d + over), high - 0.28), put(l + over, 0, top + 0.04), put(-l - over, 0, top + 0.04)], [[0, 0], [long, 0], [long, 2], [0, 2]], BOARD, -9, ICE);
  face(h, [put(-l + 0.1, -d - 0.05, high - 0.12), put(l - 0.1, -d - 0.05, high - 0.12), put(l - 0.1, -d - 1.25, high - 0.5), put(-l + 0.1, -d - 1.25, high - 0.5)], [[0, 0], [long, 0], [long, 1.2], [0, 1.2]], CANVAS, -9, ICE);
};
export const onIce = (h: Heap, stops: Stop[]) => {
  const { stairs: every, huts, benches } = rules.winter;
  for (const n of stops) {
    const side = Math.floor(n.k / every) % 2 ? 1 : -1;
    if (n.left + n.right < 16) continue;
    if (n.k % every === 6) for (const s of [1, -1] as const) stairs(h, facing(n, s, 0.15).put);
    if (n.k % huts === 9 || n.k % huts === 11) hut(h, facing(n, side, 3.4).put, n.k % huts === 9 ? PAINT : BOARD);
    if (n.k % benches === 3) bench(h, facing(n, side, 5.5).put);
  }
};
