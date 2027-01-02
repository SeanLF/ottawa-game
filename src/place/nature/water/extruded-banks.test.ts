import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import {
  BOTH,
  beam,
  type Edge,
  face,
  type Heap,
  heap,
  type Node,
  type Point,
  type Spot,
  sweep,
  TODAY,
} from "./extruded-banks.ts";

const oldHeight = (n: Node, [, from, more]: Point) => n[from] + more;
const oldPlace = (n: Node, p: Point, scale = 1): Spot => [
  n.x + n.ox * p[0] * scale,
  n.y + n.oy * p[0] * scale,
  oldHeight(n, p),
];
const oldFace = (h: Heap, p: Spot[], look: [number, number][], kind: number, level: number, show: number) => {
  const o = h.at.length / 3,
    n = new THREE.Vector3(),
    [a, b, c] = p.map((q) => new THREE.Vector3(q[0], q[2], -q[1])),
    d = p[3] ? new THREE.Vector3(p[3][0], p[3][2], -p[3][1]) : a;
  n.crossVectors(c.clone().sub(a), d.clone().sub(b).lengthSq() ? d.clone().sub(b) : c.clone().sub(b));
  if (n.lengthSq() < 1e-10) n.crossVectors(b.clone().sub(a), c.clone().sub(a));
  if (n.lengthSq() < 1e-10) return;
  n.normalize();
  p.forEach(([x, y, z], k) => {
    h.at.push(x, z, -y);
    h.up.push(n.x, n.y, n.z);
    h.look.push(look[k][0], look[k][1], kind, z - level);
    h.tell.push(level, show);
  });
  for (let k = 2; k < p.length; k += 1) h.index.push(o, o + k - 1, o + k);
};
const oldSweep = (
  h: Heap,
  nodes: Node[],
  edges: Edge[],
  show: number,
  ends: number,
  scale: (s: number) => number = () => 1,
) => {
  let run = 0;
  for (const { a, b, kind } of edges) {
    const flat = Math.abs(b[0] - a[0]) > 0.02,
      wide = Math.hypot(b[0] - a[0], a[1] === b[1] ? b[2] - a[2] : 0);
    for (let k = 1; k < nodes.length; k += 1) {
      const m = nodes[k - 1],
        n = nodes[k],
        sm = scale(m.s),
        sn = scale(n.s),
        p = [oldPlace(n, a, sn), oldPlace(m, a, sm), oldPlace(m, b, sm), oldPlace(n, b, sn)];
      const across = (q: Spot, from: number) => (flat ? from : q[2]);
      oldFace(
        h,
        p,
        [
          [n.s, across(p[0], run)],
          [m.s, across(p[1], run)],
          [m.s, across(p[2], run + wide)],
          [n.s, across(p[3], run + wide)],
        ],
        kind,
        (m.level + n.level) / 2,
        show,
      );
    }
    run += flat ? wide : 0;
  }
  if (!edges.length) return;
  const outline = [edges[0].a, ...edges.map((e) => e.b)],
    deepest = outline.reduce((l, p) => (p[1] === "level" ? Math.min(l, p[2]) : l), 0);
  for (const [k, on] of [
    [0, ends & 1],
    [nodes.length - 1, ends & 2],
  ] as const) {
    if (!on) continue;
    const n = nodes[k],
      sc = scale(n.s),
      loop: Point[] = [
        ...outline,
        [outline[outline.length - 1][0], "level", deepest],
        [outline[0][0], "level", deepest],
      ],
      flat = loop.map((p) => new THREE.Vector2(p[0] * sc, oldHeight(n, p))),
      kind = edges.reduce((most, e) => (Math.abs(e.b[0] - e.a[0]) > 0.02 ? most : e.kind), edges[0].kind);
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const q = t.map((i) => {
        const [x, y] = oldPlace(n, loop[i], sc);
        return [x, y, flat[i].y] as Spot;
      });
      oldFace(
        h,
        q,
        t.map((i) => [flat[i].x, flat[i].y]),
        kind,
        n.level,
        show,
      );
    }
  }
};
const oldBeam = (
  h: Heap,
  from: Spot,
  to: Spot,
  thick: number,
  tall: number,
  kind: number,
  level: number,
  show = BOTH,
) => {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    l = Math.hypot(dx, dy) || 1,
    nx = ((-dy / l) * thick) / 2,
    ny = ((dx / l) * thick) / 2,
    low = (p: Spot, s: number): Spot => [p[0] + nx * s, p[1] + ny * s, p[2]],
    top = (p: Spot, s: number): Spot => [p[0] + nx * s, p[1] + ny * s, p[2] + tall];
  for (const s of [-1, 1])
    oldFace(
      h,
      s < 0
        ? [low(from, s), low(to, s), top(to, s), top(from, s)]
        : [low(to, s), low(from, s), top(from, s), top(to, s)],
      s < 0
        ? [
            [0, from[2]],
            [l, to[2]],
            [l, to[2] + tall],
            [0, from[2] + tall],
          ]
        : [
            [l, to[2]],
            [0, from[2]],
            [0, from[2] + tall],
            [l, to[2] + tall],
          ],
      kind,
      level,
      show,
    );
  oldFace(
    h,
    [top(from, -1), top(to, -1), top(to, 1), top(from, 1)],
    [
      [0, 0],
      [l, 0],
      [l, thick],
      [0, thick],
    ],
    kind,
    level,
    show,
  );
  oldFace(
    h,
    [low(from, 1), low(to, 1), low(to, -1), low(from, -1)],
    [
      [0, 0],
      [l, 0],
      [l, thick],
      [0, thick],
    ],
    kind,
    level,
    show,
  );
  for (const [e, s] of [
    [from, 1],
    [to, -1],
  ] as const)
    oldFace(
      h,
      [low(e, s), low(e, -s), top(e, -s), top(e, s)],
      [
        [0, e[2]],
        [thick, e[2]],
        [thick, e[2] + tall],
        [0, e[2] + tall],
      ],
      kind,
      level,
      show,
    );
};

let seed = 135791357;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const coord = () => (rnd() - 0.5) * 40 + (rnd() < 0.05 ? 0 : rnd() * 1e-7);
const spot = (): Spot => [coord(), coord(), coord()];
const look = (n: number): [number, number][] => Array.from({ length: n }, () => [rnd() * 30 - 15, rnd() * 30 - 15]);
const same = (a: { at: number[]; up: number[]; look: number[]; tell: number[]; index: number[] }, b: typeof a) => {
  assert.deepStrictEqual(a, b);
};
test("old and new face, sweep and beam agree bit for bit on random inputs", () => {
  for (let n = 0; n < 2000; n += 1) {
    const count = rnd() < 0.5 ? 3 : 4,
      p = Array.from({ length: count }, spot),
      l = look(count),
      kind = Math.floor(rnd() * 8),
      level = rnd() * 60 - 10,
      show = Math.floor(rnd() * 4),
      now = heap(),
      was = heap();
    face(now, p, l, kind, level, show);
    oldFace(was, p, l, kind, level, show);
    same(now, was);
  }
  for (let n = 0; n < 2000; n += 1) {
    const nodes = Array.from({ length: 2 + Math.floor(rnd() * 4) }, (_, k) => ({
        x: rnd() * 10,
        y: rnd() * 10,
        ox: rnd() - 0.5,
        oy: rnd() - 0.5,
        top: 60 + rnd() * 8,
        level: 60 + rnd() * 2,
        s: k * rnd() * 3,
      })),
      edges = Array.from({ length: Math.floor(rnd() * 3) }, (_, k) => ({
        a: [rnd() * 3, rnd() < 0.5 ? "top" : "level", rnd() * 4 - 2] as Point,
        b: [rnd() * 3, rnd() < 0.5 ? "top" : "level", rnd() * 4 - 2] as Point,
        kind: 10 + k,
      })),
      show = Math.floor(rnd() * 4),
      ends = Math.floor(rnd() * 4),
      factor = rnd() * 2 + 0.1,
      scale = rnd() < 0.5 ? undefined : (s: number) => s * factor + 0.3,
      now = heap(),
      was = heap();
    sweep(now, nodes, edges, show, ends, scale);
    oldSweep(was, nodes, edges, show, ends, scale);
    same(now, was);
  }
  for (let n = 0; n < 2000; n += 1) {
    const from = spot(),
      to = spot(),
      thick = rnd() * 2,
      tall = rnd() * 4,
      kind = Math.floor(rnd() * 8),
      level = rnd() * 60 - 10,
      show = rnd() < 0.5 ? TODAY : Math.floor(rnd() * 4),
      now = heap(),
      was = heap();
    beam(now, from, to, thick, tall, kind, level, show);
    oldBeam(was, from, to, thick, tall, kind, level, show);
    same(now, was);
  }
});
