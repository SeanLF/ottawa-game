import * as THREE from "three";
import { bench, type Place } from "../water/ice";
import { BOARD, LAMP, OAK, PAINT, PANE, SNOW, WHITE } from "../water/kinds";
import { beam, face, FROST, heap, type Heap, ICE, type Spot } from "../water/sweep";
import { built } from "../water/stone";
import { hash } from "../green/chance";
import rules from "./rinks.json" with { type: "json" };
import { frameOf, type Loop, outward, pointOn, world } from "./turn";
import { sheet } from "./sheet";

export interface Rink { name: string; kind: keyof typeof rules.kinds; change: string; light: boolean; world: string; spread: number; ring: [number, number][] }
export interface Seat { x: number; y: number; z: number; face: number }
export interface Built { group: THREE.Group; level: number; seats: Seat[] }
type Height = (x: number, y: number) => number | null;
const facing = (loop: Loop, s: number, level: number): Place => { const [x, y] = pointOn(loop, s), [nx, ny] = outward(loop, s); return (along, over, high) => [x - ny * along + nx * over, y + nx * along + ny * over, level + high]; };
const post = (h: Heap, [x, y, z]: Spot, thick: number, tall: number, kind: number, show: number) => beam(h, [x - thick / 2, y, z], [x + thick / 2, y, z], thick, tall, kind, -9, show);
const cabin = (h: Heap, put: Place, [long, deep, high]: number[], show: number) => {
  const l = long / 2, wall = (a: Spot, b: Spot, low: number, up: number, thick = 0.12, kind = BOARD) => beam(h, [a[0], a[1], a[2] + low], [b[0], b[1], b[2] + low], thick, up - low, kind, -9, show), door = 0.6, bays = Math.max(1, Math.round((l - door) / 2.1));
  face(h, [put(-l, 0, 0.12), put(l, 0, 0.12), put(l, deep, 0.12), put(-l, deep, 0.12)], [[0, 0], [long, 0], [long, deep], [0, deep]], BOARD, -9, show);
  wall(put(-l, 0.06, 0), put(l, 0.06, 0), -0.6, 0.14, 0.16, OAK); wall(put(-l, deep, 0), put(l, deep, 0), -0.6, high);
  for (const s of [-l, l]) wall(put(s, 0, 0), put(s, deep, 0), -0.6, high);
  for (const side of [-1, 1]) {
    const from = side * door, to = side * l, step = (to - from) / bays;
    wall(put(from, 0, 0), put(to, 0, 0), 0.1, 0.85); wall(put(from, 0, 0), put(to, 0, 0), high - 0.42, high);
    for (let k = 0; k <= bays; k += 1) { const at = from + step * k; wall(put(at - 0.07, 0, 0), put(at + 0.07, 0, 0), 0.1, high, 0.16, OAK); }
    face(h, [put(Math.min(from, to), 0.03, 0.85), put(Math.max(from, to), 0.03, 0.85), put(Math.max(from, to), 0.03, high - 0.42), put(Math.min(from, to), 0.03, high - 0.42)], [[0, 0], [Math.abs(to - from), 0], [Math.abs(to - from), 1], [0, 1]], PANE, -9, show);
  }
  wall(put(-door, 0, 0), put(door, 0, 0), high - 0.42, high);
  face(h, [put(-door, 0.08, 0.14), put(door, 0.08, 0.14), put(door, 0.08, high - 0.42), put(-door, 0.08, high - 0.42)], [[0, 0], [1.2, 0], [1.2, 2], [0, 2]], PAINT, -9, show);
  const front = high + 0.75, back = high + 0.02, over = 0.55;
  face(h, [put(-l - 0.35, -over * 1.8, front), put(l + 0.35, -over * 1.8, front), put(l + 0.35, deep + over, back), put(-l - 0.35, deep + over, back)], [[0, 0], [long, 0], [long, deep], [0, deep]], BOARD, -9, show);
  beam(h, put(-l - 0.35, -over * 1.8, front - 0.2), put(l + 0.35, -over * 1.8, front - 0.2), 0.12, 0.24, OAK, -9, show);
  for (const s of [-l, l]) face(h, [put(s, 0, high), put(s, deep, high), put(s, 0, front - 0.18)], [[0, 0], [deep, 0], [0, 0.6]], BOARD, -9, show);
  face(h, [put(-l, 0, high), put(l, 0, high), put(l, 0, front - 0.18), put(-l, 0, front - 0.18)], [[0, 0], [long, 0], [long, 1], [0, 1]], PANE, -9, show);
};
const net = (h: Heap, at: (u: number, v: number, high: number) => Spot, u: number, way: number, show: number) => {
  const [wide, high, deep] = rules.game.goal, w = wide / 2;
  for (const s of [-w, w]) { post(h, at(u, s, 0), 0.07, high, PAINT, show); beam(h, at(u, s, 0.02), at(u + way * deep, s * 0.8, 0.02), 0.06, 0.06, PAINT, -9, show); face(h, [at(u, s, 0), at(u + way * deep, s * 0.8, 0), at(u + way * deep * 0.45, s * 0.8, high), at(u, s, high)], [[0, 0], [1, 0], [0.5, 1], [0, 1]], WHITE, -9, show); }
  beam(h, at(u, -w, high), at(u, w, high), 0.07, 0.07, PAINT, -9, show);
  face(h, [at(u + way * deep, -w * 0.8, 0), at(u + way * deep, w * 0.8, 0), at(u + way * deep * 0.45, w * 0.8, high), at(u + way * deep * 0.45, -w * 0.8, high)], [[0, 0], [1.4, 0], [1.4, 1.2], [0, 1.2]], WHITE, -9, show);
};
const heaped = (h: Heap, loop: Loop, ground: (x: number, y: number) => number, from: number, open: (s: number) => boolean, show: number) => {
  const { wide, high: [least, most] } = rules.heap, n = Math.round(loop.long), across = [0, 0.18, 0.42, 0.7, 1], shape = [0.1, 0.85, 1, 0.55, -0.12], P: THREE.Vector3[][] = [];
  for (let k = 0; k < n; k += 1) {
    const s = k * loop.long / n, [x, y] = pointOn(loop, s), [nx, ny] = outward(loop, s), lump = 0.5 * hash(Math.floor(s / 3) + 0.5, loop.long) + 0.5 * hash(k, loop.mid[0]), tall = open(s) ? 0 : least + (most - least) * lump, w = wide * (0.8 + 0.4 * lump);
    P.push(across.map((a, q) => { const off = from + a * w, px = x + nx * off, py = y + ny * off; return new THREE.Vector3(px, ground(px, py) + (tall ? shape[q] * tall : -0.4), -py); }));
  }
  const o = h.at.length / 3, up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), many = across.length;
  P.forEach((row, k) => row.forEach((p, q) => {
    up.crossVectors(a.subVectors(P[(k + 1) % n][q], P[(k + n - 1) % n][q]), b.subVectors(row[Math.min(many - 1, q + 1)], row[Math.max(0, q - 1)])).normalize();
    if (up.y < 0) up.negate();
    h.at.push(p.x, p.y, p.z); h.up.push(up.x, up.y, up.z); h.look.push(k, q * 0.4, SNOW, 1); h.tell.push(-9, show);
  }));
  for (let k = 0; k < n; k += 1) for (let q = 0; q < many - 1; q += 1) { const A = o + k * many + q, B = o + ((k + 1) % n) * many + q; h.index.push(A, B + 1, B, A, A + 1, B + 1); }
};
export const build = (rink: Rink, loop: Loop, height: Height): Built | null => {
  const row = rules.kinds[rink.kind], show = row.frost === "early" ? FROST : ICE, frame = frameOf(loop), found: number[] = [];
  for (const out of [0.15, 0.5, 0.8, 1, 1.04]) for (let s = 0; s < loop.long; s += 3) { const [x, y] = pointOn(loop, s), z = height(loop.mid[0] + (x - loop.mid[0]) * out, loop.mid[1] + (y - loop.mid[1]) * out); if (z === null) return null; found.push(z); }
  const level = Math.max(...found) + 0.04, ground = (x: number, y: number) => height(x, y) ?? level, h = heap(), group = new THREE.Group(), seats: Seat[] = [], n = Math.round(loop.long), at = (u: number, v: number, high: number): Spot => [...world(frame, u, v), level + high];
  let best = 0, gate = 0;
  for (let s = 0; s < loop.long; s += 2) { const [x, y] = pointOn(loop, s), [nx, ny] = outward(loop, s), dx = x - loop.mid[0], dy = y - loop.mid[1], side = Math.abs(-dx * Math.sin(frame.turn) + dy * Math.cos(frame.turn)) / frame.wide, far = height(x + nx * 5, y + ny * 5), score = side - (far === null ? 9 : Math.abs(far - level) * 0.3) + (ny < 0 ? 0.05 : 0); if (score > best) { best = score; gate = s; } }
  const apart = (s: number) => { const d = Math.abs(s - gate) % loop.long; return Math.min(d, loop.long - d); }, hut = rink.change === "hut", size = rink.kind === "court" ? rules.hut.court : rules.hut.other, open = (s: number) => apart(s) < (hut ? size[0] / 2 + 1.2 : rules.gap), thick = row.edge === "seat" ? rules.seat[1] : 0.12, tall = row.edge === "seat" ? rules.seat[0] : rules.board;
  if (row.edge !== "none") for (let k = 0; k < n; k += 1) {
    const s = k * loop.long / n, t = (k + 1) * loop.long / n;
    if (apart((s + t) / 2) < rules.gap / 2) continue;
    const P = [s, t].map((v) => { const [x, y] = pointOn(loop, v), [nx, ny] = outward(loop, v); return [x + nx * thick / 2, y + ny * thick / 2] as const; }), low = Math.min(...P.map(([x, y]) => ground(x, y)), level) - 0.25, [a, b] = P.map(([x, y]): Spot => [x, y, low]);
    beam(h, a, b, thick, level + tall - low, BOARD, -9, show);
    if (row.edge === "board") beam(h, [a[0], a[1], level + tall], [b[0], b[1], level + tall], 0.17, 0.05, OAK, -9, show);
  }
  heaped(h, loop, ground, row.edge === "none" ? 0 : thick + rules.heap.from, open, show);
  if (hut) cabin(h, (a, o, z) => { const p = facing(loop, gate, level)(a, o + rules.hut.back, z); return [p[0], p[1], p[2] + Math.min(0, ground(...pointOn(loop, gate)) - level) + 0.1]; }, size, show);
  for (const [k, off] of (row.edge === "seat" ? [] : [-1, 1]).entries()) {
    const s = gate + off * (hut ? size[0] / 2 + 2.4 : rules.gap / 2 + 2.4), put = facing(loop, s, 0), [x, y] = put(0, 1.1, 0), z = ground(x, y), seated: Place = (a, o, high) => { const p = put(a, o + 1.1, 0); return [p[0], p[1], z + high]; };
    if (k && rink.kind === "puddle") continue;
    bench(h, seated, show);
    for (const a of [-0.6, 0.55]) { const p = seated(a, 0, rules.sit); seats.push({ x: p[0], y: p[1], z: p[2], face: Math.atan2(...((q: number[]) => [-q[1], -q[0]] as const)(outward(loop, s))) }); }
  }
  if (row.edge === "seat") for (let k = 0; k < 9; k += 1) { const s = gate + rules.gap + 2 + hash(k, 3) * (loop.long - rules.gap * 2 - 4), put = facing(loop, s, level), p = put(0, thick / 2, tall), [nx, ny] = outward(loop, s), inward = hash(k, 8) < 0.7 ? -1 : 1; seats.push({ x: p[0], y: p[1], z: p[2], face: Math.atan2(ny * inward, nx * inward) }); }
  if (row.lines) for (const way of [-1, 1]) net(h, at, way * (frame.long / 2 - rules.game.behind), way, show);
  if (rink.light && row.lamps) for (let k = 0, many = Math.max(4, Math.round(loop.long / row.lamps)); k < many; k += 1) {
    const s = gate + (k + 0.5) * loop.long / many;
    if (open(s)) continue;
    const put = facing(loop, s, 0), [x, y] = put(0, thick + 0.45, 0), z = ground(x, y) - 0.3, top = rules.lamp;
    post(h, [x, y, z], 0.16, top + 0.3, OAK, show);
    const a = put(0, thick + 0.45, 0), b = put(0, thick - 0.75, 0);
    beam(h, [a[0], a[1], z + top + 0.2], [b[0], b[1], z + top + 0.2], 0.1, 0.1, OAK, -9, show);
    post(h, [b[0], b[1], z + top - 0.02], 0.34, 0.2, LAMP, show);
  }
  group.add(built(h), sheet(loop, frame, level, row.lines, rink.light && row.lamps > 0, show));
  return { group, level, seats };
};
