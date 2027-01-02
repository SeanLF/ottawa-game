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
const put = (n: Node, p: Point, scale: number, out: Spot): void => {
  out[0] = n.x + n.ox * p[0] * scale;
  out[1] = n.y + n.oy * p[0] * scale;
  out[2] = height(n, p);
};
export const face = (h: Heap, p: Spot[], look: [number, number][], kind: number, level: number, show: number) => {
  const o = h.at.length / 3,
    q0 = p[0],
    q1 = p[1],
    q2 = p[2],
    q3 = p[3],
    ax = q0[0],
    ay = q0[2],
    az = -q0[1],
    bx = q1[0],
    by = q1[2],
    bz = -q1[1],
    cx = q2[0],
    cy = q2[2],
    cz = -q2[1];
  let dx: number, dy: number, dz: number;
  if (q3) {
    dx = q3[0];
    dy = q3[2];
    dz = -q3[1];
  } else {
    dx = ax;
    dy = ay;
    dz = az;
  }
  const v1x = cx - ax,
    v1y = cy - ay,
    v1z = cz - az;
  let v2x = dx - bx,
    v2y = dy - by,
    v2z = dz - bz;
  if (!(v2x * v2x + v2y * v2y + v2z * v2z)) {
    v2x = cx - bx;
    v2y = cy - by;
    v2z = cz - bz;
  }
  let nx = v1y * v2z - v1z * v2y,
    ny = v1z * v2x - v1x * v2z,
    nz = v1x * v2y - v1y * v2x,
    lenSq = nx * nx + ny * ny + nz * nz;
  if (lenSq < 1e-10) {
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az,
      wx = cx - ax,
      wy = cy - ay,
      wz = cz - az;
    nx = uy * wz - uz * wy;
    ny = uz * wx - ux * wz;
    nz = ux * wy - uy * wx;
    lenSq = nx * nx + ny * ny + nz * nz;
    if (lenSq < 1e-10) return;
  }
  const scale = 1 / (Math.sqrt(lenSq) || 1);
  nx *= scale;
  ny *= scale;
  nz *= scale;
  for (let k = 0; k < p.length; k += 1) {
    const q = p[k];
    h.at.push(q[0], q[2], -q[1]);
    h.up.push(nx, ny, nz);
    h.look.push(look[k][0], look[k][1], kind, q[2] - level);
    h.tell.push(level, show);
  }
  for (let k = 2; k < p.length; k += 1) h.index.push(o, o + k - 1, o + k);
};
const stripSides = (h: Heap, nodes: Node[], edges: Edge[], show: number, scale: (s: number) => number): void => {
  let run = 0;
  const p: Spot[] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    look: [number, number][] = [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ];
  for (let e = 0; e < edges.length; e += 1) {
    const { a, b, kind } = edges[e],
      flat = Math.abs(b[0] - a[0]) > 0.02,
      wide = Math.hypot(b[0] - a[0], a[1] === b[1] ? b[2] - a[2] : 0);
    for (let k = 1; k < nodes.length; k += 1) {
      const m = nodes[k - 1],
        n = nodes[k],
        sm = scale(m.s),
        sn = scale(n.s);
      put(n, a, sn, p[0]);
      put(m, a, sm, p[1]);
      put(m, b, sm, p[2]);
      put(n, b, sn, p[3]);
      look[0][0] = n.s;
      look[1][0] = m.s;
      look[2][0] = m.s;
      look[3][0] = n.s;
      if (flat) {
        look[0][1] = run;
        look[1][1] = run;
        look[2][1] = run + wide;
        look[3][1] = run + wide;
      } else {
        look[0][1] = p[0][2];
        look[1][1] = p[1][2];
        look[2][1] = p[2][2];
        look[3][1] = p[3][2];
      }
      face(h, p, look, kind, (m.level + n.level) / 2, show);
    }
    run += flat ? wide : 0;
  }
};
interface Ends {
  h: Heap;
  edges: Edge[];
  outline: Point[];
  deepest: number;
  show: number;
}
const capAt = (ends: Ends, n: Node, sc: number): void => {
  const { h, edges, outline, deepest, show } = ends,
    last = outline[outline.length - 1],
    loop: Point[] = [...outline, [last[0], "level", deepest], [outline[0][0], "level", deepest]],
    flat: THREE.Vector2[] = [],
    q: Spot[] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    faceLook: [number, number][] = [
      [0, 0],
      [0, 0],
      [0, 0],
    ];
  let kind = edges[0].kind;
  for (let e = 0; e < edges.length; e += 1) if (Math.abs(edges[e].b[0] - edges[e].a[0]) <= 0.02) kind = edges[e].kind;
  for (let k = 0; k < loop.length; k += 1) flat.push(new THREE.Vector2(loop[k][0] * sc, height(n, loop[k])));
  for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
    for (let k = 0; k < 3; k += 1) {
      const i = t[k],
        p = loop[i],
        spot = q[k];
      spot[0] = n.x + n.ox * p[0] * sc;
      spot[1] = n.y + n.oy * p[0] * sc;
      spot[2] = flat[i].y;
      faceLook[k][0] = flat[i].x;
      faceLook[k][1] = flat[i].y;
    }
    face(h, q, faceLook, kind, n.level, show);
  }
};
export const sweep = (
  h: Heap,
  nodes: Node[],
  edges: Edge[],
  show: number,
  ends: number,
  scale: (s: number) => number = () => 1,
) => {
  stripSides(h, nodes, edges, show, scale);
  if (!edges.length) return;
  const first = edges[0].a,
    outline: Point[] = [first];
  let deepest = first[1] === "level" ? Math.min(0, first[2]) : 0;
  for (let e = 0; e < edges.length; e += 1) {
    outline.push(edges[e].b);
    const p = edges[e].b;
    if (p[1] === "level") deepest = Math.min(deepest, p[2]);
  }
  const endsAt = { h, edges, outline, deepest, show };
  if (ends & 1) capAt(endsAt, nodes[0], scale(nodes[0].s));
  if (ends & 2) capAt(endsAt, nodes[nodes.length - 1], scale(nodes[nodes.length - 1].s));
};
const lowAt = (out: Spot, p: Spot, ox: number, oy: number): void => {
    out[0] = p[0] + ox;
    out[1] = p[1] + oy;
    out[2] = p[2];
  },
  topAt = (out: Spot, p: Spot, ox: number, oy: number, tall: number): void => {
    out[0] = p[0] + ox;
    out[1] = p[1] + oy;
    out[2] = p[2] + tall;
  },
  lookAt = (pair: [number, number], x: number, y: number): void => {
    pair[0] = x;
    pair[1] = y;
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
    p: Spot[] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    look: [number, number][] = [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
    fz = from[2],
    tz = to[2];
  lowAt(p[0], from, -nx, -ny);
  lowAt(p[1], to, -nx, -ny);
  topAt(p[2], to, -nx, -ny, tall);
  topAt(p[3], from, -nx, -ny, tall);
  lookAt(look[0], 0, fz);
  lookAt(look[1], l, tz);
  lookAt(look[2], l, tz + tall);
  lookAt(look[3], 0, fz + tall);
  face(h, p, look, kind, level, show);
  lowAt(p[0], to, nx, ny);
  lowAt(p[1], from, nx, ny);
  topAt(p[2], from, nx, ny, tall);
  topAt(p[3], to, nx, ny, tall);
  lookAt(look[0], l, tz);
  lookAt(look[1], 0, fz);
  lookAt(look[2], 0, fz + tall);
  lookAt(look[3], l, tz + tall);
  face(h, p, look, kind, level, show);
  topAt(p[0], from, -nx, -ny, tall);
  topAt(p[1], to, -nx, -ny, tall);
  topAt(p[2], to, nx, ny, tall);
  topAt(p[3], from, nx, ny, tall);
  lookAt(look[0], 0, 0);
  lookAt(look[1], l, 0);
  lookAt(look[2], l, thick);
  lookAt(look[3], 0, thick);
  face(h, p, look, kind, level, show);
  lowAt(p[0], from, nx, ny);
  lowAt(p[1], to, nx, ny);
  lowAt(p[2], to, -nx, -ny);
  lowAt(p[3], from, -nx, -ny);
  face(h, p, look, kind, level, show);
  lowAt(p[0], from, nx, ny);
  lowAt(p[1], from, -nx, -ny);
  topAt(p[2], from, -nx, -ny, tall);
  topAt(p[3], from, nx, ny, tall);
  lookAt(look[0], 0, fz);
  lookAt(look[1], thick, fz);
  lookAt(look[2], thick, fz + tall);
  lookAt(look[3], 0, fz + tall);
  face(h, p, look, kind, level, show);
  lowAt(p[0], to, -nx, -ny);
  lowAt(p[1], to, nx, ny);
  topAt(p[2], to, nx, ny, tall);
  topAt(p[3], to, -nx, -ny, tall);
  lookAt(look[0], 0, tz);
  lookAt(look[1], thick, tz);
  lookAt(look[2], thick, tz + tall);
  lookAt(look[3], 0, tz + tall);
  face(h, p, look, kind, level, show);
};
