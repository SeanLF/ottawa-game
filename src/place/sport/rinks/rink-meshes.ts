import * as THREE from "three";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { hash } from "../../../base/core/hash-noise.ts";
import { type SolidSegment, segmentSolid } from "../../../base/core/solid-volume.ts";
import {
  BOTH,
  beam,
  DREAM,
  FROST,
  face,
  type Heap,
  heap,
  ICE,
  type Spot,
  TODAY,
} from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { BENCH, bench, type Place } from "../../nature/water/skate-facilities.ts";
import { BOARD, IRON, LAMP, OAK, PAINT, PANE, SNOW, WHITE } from "../../nature/water/surface-codes.ts";
import type { Fixture } from "../../street/furniture/lamps.ts";
import { sheet } from "./carved-ice-material.ts";
import { boardMesh, type Glow } from "./light-tints.ts";
import { frameOf, gateOf, type Loop, outward, type Point, pointOn, topOf, world } from "./loop-paths.ts";
import { boardsOf } from "./rink-boards.ts";
import { halo } from "./rink-halo.ts";
import rules from "./rinks.json" with { type: "json" };

export interface Rink {
  name: string;
  kind: keyof typeof rules.kinds;
  change: string;
  light: boolean;
  world: string;
  spread: number;
  glow?: Glow;
  ring: [number, number][];
}
interface Seat {
  x: number;
  y: number;
  z: number;
  face: number;
}
export interface Built {
  group: THREE.Group;
  level: number;
  seats: Seat[];
  posts: Topped<Post>[];
  solids: SolidSegment[];
  shines?: () => void;
  lamps: Fixture[];
}
type Height = (x: number, y: number) => number | null;
const facing = (loop: Loop, s: number, level: number): Place => {
  const [x, y] = pointOn(loop, s),
    [nx, ny] = outward(loop, s);
  return (along, over, high) => [x - ny * along + nx * over, y + nx * along + ny * over, level + high];
};
export const post = (h: Heap, [x, y, z]: Spot, thick: number, tall: number, kind: number, show: number) => {
  const t = thick / 2,
    c = [
      [-t, -t],
      [t, -t],
      [t, t],
      [-t, t],
    ],
    up = z + tall;
  c.forEach(([ax, ay], k) => {
    const [bx, by] = c[(k + 1) % 4];
    face(
      h,
      [
        [x + ax, y + ay, z],
        [x + bx, y + by, z],
        [x + bx, y + by, up],
        [x + ax, y + ay, up],
      ],
      [
        [0, k * thick],
        [0, (k + 1) * thick],
        [tall, (k + 1) * thick],
        [tall, k * thick],
      ],
      kind,
      -9,
      show,
    );
  });
  for (const [at, turn] of [
    [up, 1],
    [z, -1],
  ])
    face(
      h,
      (turn > 0 ? c : [...c].reverse()).map(([a, b]): Spot => [x + a, y + b, at]),
      c.map(([a, b]): [number, number] => [a, b]),
      kind,
      -9,
      show,
    );
};
const EAVES = { front: 0.75, back: 0.02, over: 0.55, ahead: 0.99, base: 0.1 };
const hutTop = (high: number, deep: number, back: number): number =>
  EAVES.base +
  high +
  EAVES.front +
  ((EAVES.back - EAVES.front) * (back + EAVES.ahead)) / (deep + EAVES.over + EAVES.ahead);
const cabin = (h: Heap, put: Place, [long, deep, high]: number[], show: number) => {
  const l = long / 2,
    wall = (a: Spot, b: Spot, low: number, up: number, thick = 0.12, kind = BOARD) =>
      beam(h, [a[0], a[1], a[2] + low], [b[0], b[1], b[2] + low], thick, up - low, kind, -9, show),
    door = 0.6,
    bays = Math.max(1, Math.round((l - door) / 2.1));
  face(
    h,
    [put(-l, 0, 0.12), put(l, 0, 0.12), put(l, deep, 0.12), put(-l, deep, 0.12)],
    [
      [0, 0],
      [long, 0],
      [long, deep],
      [0, deep],
    ],
    BOARD,
    -9,
    show,
  );
  wall(put(-l, 0.06, 0), put(l, 0.06, 0), -0.6, 0.14, 0.16, OAK);
  wall(put(-l, deep, 0), put(l, deep, 0), -0.6, high);
  for (const s of [-l, l]) wall(put(s, 0, 0), put(s, deep, 0), -0.6, high);
  for (const side of [-1, 1]) {
    const from = side * door,
      to = side * l,
      step = (to - from) / bays;
    wall(put(from, 0, 0), put(to, 0, 0), 0.1, 0.85);
    wall(put(from, 0, 0), put(to, 0, 0), high - 0.42, high);
    for (let k = 0; k <= bays; k += 1) {
      const at = from + step * k;
      wall(put(at - 0.07, 0, 0), put(at + 0.07, 0, 0), 0.1, high, 0.16, OAK);
    }
    face(
      h,
      [
        put(Math.min(from, to), 0.03, 0.85),
        put(Math.max(from, to), 0.03, 0.85),
        put(Math.max(from, to), 0.03, high - 0.42),
        put(Math.min(from, to), 0.03, high - 0.42),
      ],
      [
        [0, 0],
        [Math.abs(to - from), 0],
        [Math.abs(to - from), 1],
        [0, 1],
      ],
      PANE,
      -9,
      show,
    );
  }
  wall(put(-door, 0, 0), put(door, 0, 0), high - 0.42, high);
  face(
    h,
    [put(-door, 0.08, 0.14), put(door, 0.08, 0.14), put(door, 0.08, high - 0.42), put(-door, 0.08, high - 0.42)],
    [
      [0, 0],
      [1.2, 0],
      [1.2, 2],
      [0, 2],
    ],
    PAINT,
    -9,
    show,
  );
  const front = high + EAVES.front,
    back = high + EAVES.back,
    { over, ahead } = EAVES;
  face(
    h,
    [
      put(-l - 0.35, -ahead, front),
      put(l + 0.35, -ahead, front),
      put(l + 0.35, deep + over, back),
      put(-l - 0.35, deep + over, back),
    ],
    [
      [0, 0],
      [long, 0],
      [long, deep],
      [0, deep],
    ],
    BOARD,
    -9,
    show,
  );
  beam(h, put(-l - 0.35, -over * 1.8, front - 0.2), put(l + 0.35, -over * 1.8, front - 0.2), 0.12, 0.24, OAK, -9, show);
  for (const s of [-l, l])
    face(
      h,
      [put(s, 0, high), put(s, deep, high), put(s, 0, front - 0.18)],
      [
        [0, 0],
        [deep, 0],
        [0, 0.6],
      ],
      BOARD,
      -9,
      show,
    );
  face(
    h,
    [put(-l, 0, high), put(l, 0, high), put(l, 0, front - 0.18), put(-l, 0, front - 0.18)],
    [
      [0, 0],
      [long, 0],
      [long, 1],
      [0, 1],
    ],
    PANE,
    -9,
    show,
  );
};
const net = (h: Heap, at: (u: number, v: number, high: number) => Spot, u: number, way: number, show: number) => {
  const [wide, high, deep] = rules.game.goal,
    w = wide / 2;
  for (const s of [-w, w]) {
    post(h, at(u, s, 0), 0.07, high, PAINT, show);
    beam(h, at(u, s, 0.02), at(u + way * deep, s * 0.8, 0.02), 0.06, 0.06, PAINT, -9, show);
    face(
      h,
      [at(u, s, 0), at(u + way * deep, s * 0.8, 0), at(u + way * deep * 0.45, s * 0.8, high), at(u, s, high)],
      [
        [0, 0],
        [1, 0],
        [0.5, 1],
        [0, 1],
      ],
      WHITE,
      -9,
      show,
    );
  }
  beam(h, at(u, -w, high), at(u, w, high), 0.07, 0.07, PAINT, -9, show);
  face(
    h,
    [
      at(u + way * deep, -w * 0.8, 0),
      at(u + way * deep, w * 0.8, 0),
      at(u + way * deep * 0.45, w * 0.8, high),
      at(u + way * deep * 0.45, -w * 0.8, high),
    ],
    [
      [0, 0],
      [1.4, 0],
      [1.4, 1.2],
      [0, 1.2],
    ],
    WHITE,
    -9,
    show,
  );
};
const heaped = (
  h: Heap,
  loop: Loop,
  ground: (x: number, y: number) => number,
  level: number,
  from: number,
  open: (s: number) => boolean,
  show: number,
) => {
  const {
      wide,
      high: [least, most],
    } = rules.heap,
    n = Math.round(loop.long),
    across = [0, 0.18, 0.42, 0.7, 1],
    shape = [0.1, 0.85, 1, 0.55, 0],
    P: THREE.Vector3[][] = [];
  for (let k = 0; k < n; k += 1) {
    const s = (k * loop.long) / n,
      [x, y] = pointOn(loop, s),
      [nx, ny] = outward(loop, s),
      lump = 0.5 * hash(Math.floor(s / 3) + 0.5, loop.long) + 0.5 * hash(k, loop.mid[0]),
      rise = Math.max(0, level - ground(x + nx, y + ny)),
      tall = open(s) ? 0 : least + (most - least) * lump,
      sunk = tall || rise > rules.bank ? -0.12 : -0.4,
      w = wide * (0.8 + 0.4 * lump) + rise * 1.9;
    P.push(
      across.map((a, q) => {
        const off = from + a * w,
          px = x + nx * off,
          py = y + ny * off;
        return new THREE.Vector3(
          px,
          ground(px, py) + shape[q] * tall + (sunk < -0.2 || a === 1 ? sunk : rise * (1 - a * a * (3 - 2 * a))),
          -py,
        );
      }),
    );
  }
  const o = h.at.length / 3,
    up = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    many = across.length;
  P.forEach((row, k) =>
    row.forEach((p, q) => {
      up.crossVectors(
        a.subVectors(P[(k + 1) % n][q], P[(k + n - 1) % n][q]),
        b.subVectors(row[Math.min(many - 1, q + 1)], row[Math.max(0, q - 1)]),
      ).normalize();
      if (up.y < 0) up.negate();
      h.at.push(p.x, p.y, p.z);
      h.up.push(up.x, up.y, up.z);
      h.look.push(k, q * 0.4, SNOW, 1);
      h.tell.push(-9, show);
    }),
  );
  for (let k = 0; k < n; k += 1)
    for (let q = 0; q < many - 1; q += 1) {
      const A = o + k * many + q,
        B = o + ((k + 1) % n) * many + q;
      h.index.push(A, B + 1, B, A, A + 1, B + 1);
    }
};
export const build = (rink: Rink, loop: Loop, height: Height, visibility?: number): Built | null => {
  const row = rules.kinds[rink.kind],
    show = visibility ?? (row.frost === "early" ? FROST : ICE),
    frame = frameOf(loop);
  const top = topOf(loop, height);
  if (top === null) return null;
  const level = top + 0.04,
    ground = (x: number, y: number) => height(x, y) ?? level,
    h = heap(),
    group = new THREE.Group(),
    seats: Seat[] = [],
    posts: Topped<Post>[] = [],
    lamps: Fixture[] = [],
    at = (u: number, v: number, high: number): Spot => [...world(frame, u, v), level + high];
  const gate = gateOf(
    loop,
    frame,
    level,
    height,
    rules.gates[rink.name as keyof typeof rules.gates] as Point | undefined,
  );
  const apart = (s: number) => {
      const d = Math.abs(s - gate) % loop.long;
      return Math.min(d, loop.long - d);
    },
    hut = rink.change === "hut",
    size = rink.kind === "court" ? rules.hut.court : rules.hut.other,
    ways = rules.ways[row.edge as keyof typeof rules.ways],
    way = (s: number) => {
      const part = loop.long / ways,
        d = (((s - gate) % part) + part) % part;
      return Math.min(d, part - d);
    },
    open = (s: number) => apart(s) < (hut ? size[0] : rules.gap) / 2 + rules.trodden || way(s) < rules.gap / 2 + 0.7,
    thick = row.edge === "seat" ? rules.seat[1] : rules.edge.thick,
    tall = row.edge === "seat" ? rules.seat[0] : rules.board,
    [railWide, rail] = rules.edge.rail,
    panels =
      row.edge === "none" && !rink.glow
        ? []
        : boardsOf(loop, { thick, tall, level, ground, skip: (v) => way(v) < rules.gap / 2 }),
    board = rink.glow ? boardMesh(loop, rink.glow, panels, show) : null,
    solids = panels.map(({ solid }) => solid);
  for (const { solid } of panels) {
    const {
      footprint: { from, to },
      bottom,
      top,
    } = solid;
    if (!board) beam(h, [...from, bottom], [...to, bottom], thick, top - bottom, BOARD, -9, show);
    if (row.edge === "board") {
      beam(h, [...from, top], [...to, top], railWide, rail, OAK, -9, show);
      solids.push(segmentSolid(from, to, railWide / 2, { bottom: top, top: top + rail }));
    }
  }
  heaped(h, loop, ground, level, row.edge === "none" ? 0 : thick + rules.heap.from, open, show);
  if (hut)
    for (let a = -size[0] / 2; a <= size[0] / 2 + 0.01; a += size[0] / Math.ceil(size[0] / 0.8))
      for (let o = 0.4; o < size[1]; o += 0.8) {
        const [x, y] = facing(loop, gate, level)(a, o + rules.hut.back, 0);
        posts.push({ x, y, r: 0.5, tall: hutTop(size[2], size[1], o) });
      }
  if (hut)
    cabin(
      h,
      (a, o, z) => {
        const p = facing(loop, gate, level)(a, o + rules.hut.back, z);
        return [p[0], p[1], p[2] + Math.min(0, ground(...pointOn(loop, gate)) - level) + EAVES.base];
      },
      size,
      show,
    );
  for (const [k, off] of (row.edge === "seat" ? [] : [-1, 1]).entries()) {
    const s = gate + off * (hut ? size[0] / 2 + 2.4 : rules.gap / 2 + 2.4),
      put = facing(loop, s, 0),
      [x, y] = put(0, 1.1, 0),
      z = ground(x, y),
      seated: Place = (a, o, high) => {
        const p = put(a, o + 1.1, 0);
        return [p[0], p[1], z + high];
      };
    if ((k && rink.kind === "puddle") || level - z > rules.bank) continue;
    bench(h, seated, show);
    for (const a of [-0.9, 0, 0.9]) {
      const [bx, by] = seated(a, 0, 0);
      posts.push({ x: bx, y: by, r: 0.3, low: true, tall: BENCH });
    }
    for (const a of [-0.6, 0.55]) {
      const p = seated(a, 0, 0);
      seats.push({
        x: p[0],
        y: p[1],
        z: p[2],
        face: Math.atan2(...((q: number[]) => [-q[1], -q[0]] as const)(outward(loop, s))),
      });
    }
  }
  if (row.edge === "seat")
    for (let k = 0; k < 9; k += 1) {
      const s = gate + rules.gap + 2 + hash(k, 3) * (loop.long - rules.gap * 2 - 4),
        put = facing(loop, s, level),
        [nx, ny] = outward(loop, s),
        inward = hash(k, 8) < 0.7 ? -1 : 1,
        p = put(0, thick / 2 + inward * 0.12, 0);
      seats.push({ x: p[0], y: p[1], z: p[2], face: Math.atan2(ny * inward, nx * inward) });
    }
  if (row.lines)
    for (const end of [-1, 1]) {
      net(h, at, end * (frame.long / 2 - rules.game.behind), end, show);
      for (const v of [-0.8, 0, 0.8]) {
        const [x, y] = at(end * (frame.long / 2 - rules.game.behind + 0.6), v, 0);
        posts.push({ x, y, r: 0.35, tall: rules.game.goal[1] });
      }
    }
  if (rink.light && row.lamps)
    for (let k = 0, many = Math.max(4, Math.round(loop.long / row.lamps)); k < many; k += 1) {
      const s = gate + ((k + 0.5) * loop.long) / many;
      if (open(s)) continue;
      const put = facing(loop, s, 0),
        [x, y] = put(0, thick + 0.45, 0),
        [nx, ny] = outward(loop, s),
        low = ground(x, y),
        top = low + rules.lamp.high,
        hx = x - nx * 0.35,
        hy = y - ny * 0.35;
      post(h, [x, y, low - 0.3], 0.13, rules.lamp.high + 0.4, IRON, TODAY);
      post(h, [x, y, low - 0.3], 0.2, rules.lamp.high + 0.4, OAK, DREAM);
      beam(h, [x, y, top], [hx, hy, top], 0.07, 0.07, OAK, -9, BOTH);
      post(h, [hx, hy, top - 0.05], 0.36, 0.14, LAMP, BOTH);
      posts.push({ x, y, r: 0.14, tall: rules.lamp.high + 0.1 });
      lamps.push({
        at: [hx, top - 0.05, -hy],
        lumens: rules.lamp.lumens,
        kelvin: rules.lamp.kelvin,
        ...(rules.lamp.aim === "down" && { aim: "down" as const }),
      });
    }
  group.userData.lamps = lamps;
  group.add(built(h), sheet(loop, frame, level, row.lines, rink.light && row.lamps > 0, show));
  if (board) group.add(board);
  const round = rink.glow ? halo(loop, rink.glow, level) : null;
  if (round) group.add(round.group);
  return { group, level, seats, posts, solids, lamps, shines: round?.step };
};
