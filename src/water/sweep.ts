import * as THREE from "three";

export interface Node {
  x: number;
  y: number;
  ox: number;
  oy: number;
  top: number;
  level: number;
  s: number;
}
export type Point = [off: number, from: "top" | "level", more: number];
export interface Edge {
  a: Point;
  b: Point;
  kind: number;
}
export interface Heap {
  at: number[];
  up: number[];
  look: number[];
  tell: number[];
  index: number[];
}
export const heap = (): Heap => ({ at: [], up: [], look: [], tell: [], index: [] });
export const BOTH = 0,
  DREAM = 1,
  TODAY = 2,
  ICE = 3,
  ICE_TODAY = 4,
  FROST = 5,
  WARM_DREAM = 6,
  WARM = 7;
export type Spot = [x: number, y: number, z: number];

const height = (n: Node, [, from, more]: Point) => n[from] + more;
const place = (n: Node, p: Point, scale = 1): Spot => [
  n.x + n.ox * p[0] * scale,
  n.y + n.oy * p[0] * scale,
  height(n, p),
];
export const face = (h: Heap, p: Spot[], look: [number, number][], kind: number, level: number, show: number) => {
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
export const sweep = (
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
        p = [place(n, a, sn), place(m, a, sm), place(m, b, sm), place(n, b, sn)];
      const across = (q: Spot, from: number) => (flat ? from : q[2]);
      face(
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
      flat = loop.map((p) => new THREE.Vector2(p[0] * sc, height(n, p))),
      kind = edges.reduce((most, e) => (Math.abs(e.b[0] - e.a[0]) > 0.02 ? most : e.kind), edges[0].kind);
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const q = t.map((i) => {
        const [x, y] = place(n, loop[i], sc);
        return [x, y, flat[i].y] as Spot;
      });
      face(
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
export const beam = (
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
    face(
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
  face(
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
  face(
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
    face(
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
