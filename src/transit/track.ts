import { identified } from "../contracts/material-looks.ts";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { me, patch, stands, uni } from "../core/core";
import { holds } from "../bridge/deckfloor";
import { lay } from "../bridge/decks";
import { block, face, type Heap, heap, raise } from "../bridge/masonry";
import { oneDrawing } from "../draw/onecopy";
import { past } from "../core/past";
import { halls, wellsOf } from "./concourse";
import { shown, type When } from "./shown";
import { BRIDGE, nearest, type Path, rail, spot, type Timetable, TUNNEL } from "./timetable";

export interface Station {
  name: string;
  at: [number, number];
  under: boolean;
  platforms: { at: number[]; z: number }[];
  own: number[];
}
interface Side {
  s: number;
  off: number;
  path: Path;
}
const STEP = 6,
  CHUNK = 192,
  MAST = 44,
  WIRE = 5,
  GAUGE = 0.7175,
  STONE = 0,
  OAK = 2,
  EARTH = 4,
  GREEN = 5,
  SPAN = 2.4,
  PLATFORM = 3.1,
  DEEP = 21,
  OUT = 2.5,
  DRY = -99,
  SEEN = 1700,
  FINE = 260;
const PART = { ballast: 0, rail: 1, dark: 2, edge: 3, lamp: 4, mouth: 5, slab: 6 };
const paint = patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }),
    identified("track"),
    "attribute vec3 way; varying vec3 vWay; varying float vDream;",
    "vWay = way; vDream = dreamAt(vec2(position.x, -position.z));",
    "varying vec3 vWay; varying float vDream;",
    {
      color_fragment: `
float part = floor(vWay.z + 0.5), grit = noise2(vWay.xy * 26.0) * 0.6 + noise2(vWay.xy * 61.0) * 0.4, fw = fwidth(vWay.y), tie = box1(0.31, 0.69, fract(vWay.y / 0.7), fw / 0.7 + 0.02) * step(abs(vWay.x), 1.22); tie = mix(tie, 0.38 * step(abs(vWay.x), 1.22), smoothstep(0.2, 0.7, fw));
vec3 stones = mix(vec3(0.16, 0.145, 0.125), vec3(0.36, 0.335, 0.30), grit) * (0.85 + 0.3 * noise2(vWay.xy * 0.7)); stones = mix(stones, vec3(0.13, 0.085, 0.055), 0.45 * smoothstep(0.28, 0.0, abs(abs(vWay.x) - ${GAUGE.toFixed(4)})));
vec3 c = part < 0.5 ? mix(stones, vec3(0.42, 0.40, 0.37) * (0.85 + 0.2 * grit), tie) : part < 1.5 ? mix(vec3(0.10, 0.062, 0.04), vec3(0.36, 0.35, 0.34), step(abs(vWay.x), 0.03)) : part < 2.5 ? vec3(0.018, 0.021, 0.022) : part < 3.5 ? mix(vec3(0.62, 0.56, 0.40), vec3(0.74, 0.67, 0.47), step(0.5, fract(vWay.y * 3.4)) * step(0.5, fract(vWay.x * 6.8))) : part < 4.5 ? vec3(0.55, 0.48, 0.36) : part < 5.5 ? vec3(0.006) : vec3(0.40, 0.385, 0.35) * (0.86 + 0.2 * grit);
if (vDream > 0.01) {
  float lush = noise2(vWay.xy * 9.0) * 0.6 + noise2(vWay.xy * 31.0) * 0.4, mown = step(abs(abs(vWay.x) - ${GAUGE.toFixed(4)}), 0.085); vec3 lawn = mix(vec3(0.060, 0.115, 0.022), vec3(0.150, 0.215, 0.048), lush) * (0.8 + 0.4 * noise2(vWay.xy * 0.6)); lawn = mix(lawn, vec3(0.17, 0.15, 0.115), mown);
  float board = fract(vWay.x / 0.19), plank = hash2(vec2(floor(vWay.x / 0.19), 4.0)); vec3 deck = mix(vec3(0.24, 0.150, 0.080), vec3(0.36, 0.235, 0.130), plank) * (0.85 + 0.3 * noise2(vWay.xy * vec2(18.0, 1.3))) * (1.0 - 0.6 * (1.0 - box1(0.04, 0.96, board, fwidth(vWay.x / 0.19) + 0.02)));
  c = mix(c, part < 0.5 ? lawn : part > 5.5 ? deck : c, smoothstep(0.2, 0.8, vDream)); if (part > 1.5 && part < 2.5 && vDream > 0.5) discard;
}
diffuseColor.rgb = c; if (part > 0.5 && part < 2.5 || part > 4.5 && part < 5.5) ploughed = 1.0;`,
      roughnessmap_fragment: "if (vWay.z > 0.5 && vWay.z < 1.5 && abs(vWay.x) < 0.03) roughnessFactor = 0.32;",
      emissivemap_fragment: `if (vWay.z > 3.5 && vWay.z < 4.5) totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * 1.8 * uNight;
if (vWay.z > 2.5 && vWay.z < 3.5 || vWay.z > 5.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * 0.42 * uNight;
if (vWay.z > 4.5 && vWay.z < 5.5) for (float k = 1.0; k < 8.0; k += 1.0) { float near = 1.0 / (1.0 + k * 0.55); totalEmissiveRadiance += vec3(1.0, 0.74, 0.44) * (0.5 + 0.7 * near) * (1.0 - smoothstep(0.012 * near, 0.035 * near, distance(vec2(abs(vWay.x), vWay.y), vec2(0.9, 0.42) * near))); }`,
    },
  ),
  thread = new THREE.LineBasicMaterial({ color: 0x15191b, transparent: true, opacity: 0.4, depthWrite: false });
interface Way {
  at: number[];
  up: number[];
  way: number[];
  index: number[];
}
const fresh = (): Way => ({ at: [], up: [], way: [], index: [] });
const sheet = (w: Way, p: number[][], look: [number, number][], part: number): void => {
  const [a, b, c] = p.map(([x, y, z]) => new THREE.Vector3(x, z, -y)),
    n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(),
    o = w.at.length / 3;
  p.forEach(([x, y, z], k) => {
    w.at.push(x, z, -y);
    w.up.push(n.x, n.y, n.z);
    w.way.push(look[k][0], look[k][1], part);
  });
  for (let k = 2; k < p.length; k += 1) w.index.push(o, o + k - 1, o + k);
};
const bar = (w: Way, a: number[], b: number[], wide: number, part: number): void => {
  const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
    v = Math.abs(u.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-u.y, u.x, 0).normalize(),
    t = u.clone().cross(v),
    at = (p: number[], i: number, j: number) =>
      [0, 1, 2].map((k) => p[k] + ((v.getComponent(k) * i + t.getComponent(k) * j) * wide) / 2);
  for (const [i, j, k, l] of [
    [-1, -1, 1, -1],
    [1, -1, 1, 1],
    [1, 1, -1, 1],
    [-1, 1, -1, -1],
  ])
    sheet(
      w,
      [at(a, i, j), at(a, k, l), at(b, k, l), at(b, i, j)],
      [
        [1, 0],
        [1, 0],
        [1, 0],
        [1, 0],
      ],
      part,
    );
};
const point = (path: Path, s: number, off: number, up: number): number[] => {
  const p = spot(path, s);
  return [p.x + p.dy * off, p.y - p.dx * off, rail(path, s) + up];
};
const lowAt = ({ far, low }: Path, s: number): number => {
  let k = 1;
  while (k < far.length - 1 && far[k] < s) k += 1;
  return low
    ? low[k - 1] + (low[k] - low[k - 1]) * Math.max(0, Math.min(1, (s - far[k - 1]) / (far[k] - far[k - 1] || 1)))
    : 0;
};

const strip = (w: Way, h: Heap, path: Path, a: number, b: number, other: Path): void => {
  const high = spot(path, (a + b) / 2).kind === BRIDGE,
    line = (off: number, up: number, off2: number, up2: number, part: number, own = 0) =>
      sheet(
        w,
        [point(path, a, off, up), point(path, b, off, up), point(path, b, off2, up2), point(path, a, off2, up2)],
        [
          [off - own, a],
          [off - own, b],
          [off2 - own, b],
          [off2 - own, a],
        ],
        part,
      );
  line(1.75, -0.17, -1.75, -0.17, PART.ballast);
  for (const r of [GAUGE, -GAUGE]) {
    line(r + 0.036, 0, r - 0.036, 0, PART.rail, r);
    line(r + 0.036, -0.18, r + 0.036, 0, PART.rail);
    line(r - 0.036, 0, r - 0.036, -0.18, PART.rail);
  }
  if (!high) {
    line(2.7, -0.75, 1.75, -0.17, PART.ballast);
    line(-1.75, -0.17, -2.7, -0.75, PART.ballast);
    return;
  }
  const out =
      nearest(other, point(path, a, 1, 0)[0], point(path, a, 1, 0)[1]).off >
      nearest(other, point(path, a, -1, 0)[0], point(path, a, -1, 0)[1]).off
        ? 1
        : -1,
    wall = (o1: number, u1: number, o2: number, u2: number) =>
      face(
        h,
        [point(path, a, o1, u1), point(path, b, o1, u1), point(path, b, o2, u2), point(path, a, o2, u2)] as [
          number,
          number,
          number,
        ][],
        [
          [a, u1],
          [b, u1],
          [b, u2],
          [a, u2],
        ],
        STONE,
        DRY,
      );
  wall(out * 2.3, -1.25, out * 2.3, 0.22);
  wall(out * 2.3, 0.22, out * 1.95, 0.22);
  wall(out * 1.95, 0.22, out * 1.75, -0.2);
  wall(out * 2.3, -1.25, -out * 2.3, -1.25);
  wall(-out * 1.75, -0.17, -out * 2.3, -0.17);
  wall(-out * 2.3, -0.17, -out * 2.3, -1.25);
};
const pier = (h: Heap, path: Path, s: number): void => {
  const low = lowAt(path, s) - 1,
    top = rail(path, s) - 1.2;
  if (top - low < 2.2) return;
  const a = point(path, s, 1.7, 0),
    b = point(path, s, -1.7, 0);
  block(h, [a[0], a[1], low], [b[0], b[1], low], 1.3, top - low, STONE, DRY);
};
const mast = (w: Way, a: Path, b: Path, s: number): number[][] => {
  const p = point(a, s, 0, 0),
    near = nearest(b, p[0], p[1]),
    q = point(b, near.s, 0, 0),
    gap = Math.hypot(q[0] - p[0], q[1] - p[1]),
    arm = (to: number[], from: number[]) => bar(w, from, [to[0], to[1], to[2] + WIRE + 0.45], 0.07, PART.dark);
  if (gap < 7) {
    const foot = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.min(p[2], q[2]) - 0.5];
    bar(w, foot, [foot[0], foot[1], foot[2] + WIRE + 1.9], 0.15, PART.dark);
    for (const t of [p, q]) arm(t, [foot[0], foot[1], foot[2] + WIRE + 1.2]);
  } else
    for (const [path, at] of [
      [a, s],
      [b, near.s],
    ] as const) {
      const t = point(path, at, 0, 0),
        one = point(path, at, 2.6, 0),
        two = point(path, at, -2.6, 0),
        other = path === a ? q : p,
        foot =
          Math.hypot(one[0] - other[0], one[1] - other[1]) > Math.hypot(two[0] - other[0], two[1] - other[1])
            ? one
            : two;
      bar(w, [foot[0], foot[1], t[2] - 0.5], [foot[0], foot[1], t[2] + WIRE + 1.4], 0.15, PART.dark);
      arm(t, [foot[0], foot[1], t[2] + WIRE + 0.7]);
    }
  return [p, q];
};
const wire = (to: number[], a: number[], b: number[]): void => {
  const at = (u: number, up: number) => [
      a[0] + (b[0] - a[0]) * u,
      a[2] + (b[2] - a[2]) * u + WIRE + up,
      -(a[1] + (b[1] - a[1]) * u),
    ],
    hang = (u: number) => 0.45 + 0.8 * (2 * u - 1) ** 2;
  to.push(...at(0, 0), ...at(1, 0));
  for (let k = 0; k < 6; k += 1) to.push(...at(k / 6, hang(k / 6)), ...at((k + 1) / 6, hang((k + 1) / 6)));
};
const mouth = (w: Way, h: Heap, path: Path, other: Path, s: number, into: 1 | -1, deep: number, room: number): void => {
  const HIGH = 5.5,
    frame = (k: number) => {
      const p = point(path, s + into * k, 0, 0),
        q = point(other, nearest(other, p[0], p[1]).s, 0, 0),
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        half = l / 2 + room,
        u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      return (off: number, up: number): [number, number, number] => [
        (p[0] + q[0]) / 2 + u[0] * off * half,
        (p[1] + q[1]) / 2 + u[1] * off * half,
        Math.min(p[2], q[2]) + up,
      ];
    };
  const wide = (at: ReturnType<typeof frame>, side: number, more: number, up: number): [number, number, number] => {
    const a = at(side, up),
      b = at(0, up),
      l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    return [a[0] + ((a[0] - b[0]) / l) * more, a[1] + ((a[1] - b[1]) / l) * more, a[2]];
  };
  for (let k = 0; k < deep; k += 3.5) {
    const a = frame(k),
      b = frame(Math.min(deep, k + 3.5));
    for (const side of [-1, 1]) {
      block(h, wide(a, side, 0.4, -1.4), wide(b, side, 0.4, -1.4), 0.8, HIGH + 1.4, STONE, DRY);
    }
    face(
      h,
      [wide(a, -1, 0.8, HIGH), wide(a, 1, 0.8, HIGH), wide(b, 1, 0.8, HIGH), wide(b, -1, 0.8, HIGH)],
      [
        [0, 0],
        [9, 0],
        [9, 3.5],
        [0, 3.5],
      ],
      STONE,
      DRY,
    );
    face(
      h,
      [
        wide(a, -1, 0.8, HIGH + 0.7),
        wide(b, -1, 0.8, HIGH + 0.7),
        wide(b, 1, 0.8, HIGH + 0.7),
        wide(a, 1, 0.8, HIGH + 0.7),
      ],
      [
        [0, k],
        [0, k + 3.5],
        [9, k + 3.5],
        [9, k],
      ],
      EARTH,
      DRY,
    );
    for (const side of [-1, 1])
      face(
        h,
        [
          wide(a, side, 0.8, HIGH),
          wide(b, side, 0.8, HIGH),
          wide(b, side, 0.8, HIGH + 0.7),
          wide(a, side, 0.8, HIGH + 0.7),
        ],
        [
          [k, 0],
          [k + 3.5, 0],
          [k + 3.5, 0.7],
          [k, 0.7],
        ],
        STONE,
        DRY,
      );
  }
  const a = frame(0),
    b = frame(0.6);
  block(h, wide(a, -1, 1.1, HIGH - 0.1), wide(a, 1, 1.1, HIGH - 0.1), 0.9, 1.25, STONE, DRY);
  for (const side of [-1, 1]) {
    const out = frame(-8);
    block(h, wide(out, side, 0.9, -1.4), wide(a, side, 0.4, -1.4), 0.6, 4.4, STONE, DRY);
  }
  sheet(
    w,
    [wide(b, -1, 0.1, -1.2), wide(b, 1, 0.1, -1.2), wide(b, 1, 0.1, HIGH), wide(b, -1, 0.1, HIGH)],
    [
      [-1, -0.55],
      [1, -0.55],
      [1, 0.72],
      [-1, 0.72],
    ],
    PART.mouth,
  );
};
const platform = (
  w: Way,
  h: Heap,
  { at: steps, z }: Station["platforms"][number],
  foot: number,
  wells: THREE.Vector2[][],
): void => {
  const ring: THREE.Vector2[] = [];
  for (let k = 0, x = 0, y = 0; k < steps.length; k += 2) {
    x += steps[k] / 10;
    y += steps[k + 1] / 10;
    ring.push(new THREE.Vector2(x, y));
  }
  if (ring[0].distanceTo(ring[ring.length - 1]) < 0.2) ring.pop();
  const xs = ring.map((p) => p.x),
    ys = ring.map((p) => p.y),
    x0 = Math.min(...xs) - 1,
    y0 = Math.min(...ys) - 1,
    n = Math.ceil((Math.max(...xs) - x0) / 2) + 2,
    rows = Math.ceil((Math.max(...ys) - y0) / 2) + 2;
  const closed = (r: THREE.Vector2[]) =>
      [...r, r[0]].map((p) => [p.x, p.y, z, foot] as [number, number, number, number]),
    mine = wells.filter(([p]) => holds([closed(ring)], p.x, p.y)),
    points = [ring, ...mine].flat();
  lay({
    name: "",
    dry: 1,
    rings: [ring, ...mine].map(closed),
    v: [],
    t: [],
    grid: { x: x0, y: y0, n, z: new Array(n * rows).fill(z) },
    roads: [],
    truss: [],
    when: () => !past(x0, y0),
  });
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, mine)) {
    const p = [a, b, c].map((k) => [points[k].x, points[k].y, z]),
      area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
    if (area < 0) p.reverse();
    sheet(
      w,
      p,
      p.map(([x, y]) => [x, y]),
      PART.slab,
    );
  }
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % ring.length],
      l = a.distanceTo(b);
    face(
      h,
      [
        [a.x, a.y, foot],
        [b.x, b.y, foot],
        [b.x, b.y, z],
        [a.x, a.y, z],
      ],
      [
        [0, 0],
        [l, 0],
        [l, z - foot],
        [0, z - foot],
      ],
      STONE,
      DRY,
    );
  });
};
const plate = mergeGeometries([
  new THREE.PlaneGeometry(3.2, 0.5).translate(0, 0, 0.03),
  new THREE.PlaneGeometry(3.2, 0.5).rotateY(Math.PI).translate(0, 0, -0.03),
]);
const roof = (edge: Way, w: Way, h: Heap, { path, s, off }: Side, board: THREE.Material): THREE.Mesh => {
  const way = Math.sign(off),
    at = (along: number, more: number, up: number) =>
      point(path, s + along, off + way * more, up) as [number, number, number],
    STAGE = 0.35;
  for (let k = -48; k < 48; k += 6)
    sheet(
      edge,
      [
        at(k, 0.05, STAGE + 0.015),
        at(k + 6, 0.05, STAGE + 0.015),
        at(k + 6, 0.6, STAGE + 0.015),
        at(k, 0.6, STAGE + 0.015),
      ],
      [
        [0, k],
        [0, k + 6],
        [0.55, k + 6],
        [0.55, k],
      ],
      PART.edge,
    );
  for (let k = -30; k < 30; k += 6) {
    const a = at(k, 1.75, STAGE + 3.15),
      b = at(k + 6, 1.75, STAGE + 3.15);
    block(h, a, b, 3.1, 0.16, OAK, DRY);
    sheet(
      w,
      [
        at(k + 1, 1.5, STAGE + 3.13),
        at(k + 5, 1.5, STAGE + 3.13),
        at(k + 5, 1.62, STAGE + 3.13),
        at(k + 1, 1.62, STAGE + 3.13),
      ],
      [
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      PART.lamp,
    );
    if ((k + 30) % 12 === 0 || k === 24) {
      const x = k === 24 ? k + 5.6 : k + 0.4,
        foot = at(x, 2.5, STAGE);
      block(h, foot, at(x + 0.16, 2.5, STAGE), 0.16, 3.15, OAK, DRY);
    }
    if ((k + 30) % 12 === 6)
      block(h, at(k + 1, 2.5, STAGE + 0.02), at(k + 3.4, 2.5, STAGE + 0.02), 0.5, 0.44, OAK, DRY);
  }
  const sign = new THREE.Mesh(plate, board),
    p = at(0, 0.28, STAGE + 2.86),
    d = spot(path, s);
  sign.position.set(p[0], p[2], -p[1]);
  sign.rotation.y = Math.atan2(d.dy, d.dx) + (way > 0 ? 0 : Math.PI);
  return sign;
};
const post = (h: Heap, [x, y, z]: [number, number, number], thick: number, tall: number): void => {
  const r = thick / 2,
    ring = [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ].map(([a, b]) => [x + a, y + b] as const);
  ring.forEach(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % 4];
    face(
      h,
      [
        [ax, ay, z],
        [bx, by, z],
        [bx, by, z + tall],
        [ax, ay, z + tall],
      ],
      [
        [0, 0.03],
        [0, 0.2],
        [tall, 0.2],
        [tall, 0.03],
      ],
      OAK,
      DRY,
    );
  });
};
const hall = (h: Heap, w: Way, a: Path, b: Path, s: number, [left, right]: [number, number]): void => {
  const EAVE = 4.5,
    RIDGE = 6.6,
    BAY = 6,
    HALF = 45,
    frame = (k: number) => {
      const p = point(a, s + k, 0, 0),
        q = point(b, nearest(b, p[0], p[1]).s, 0, 0),
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        u = [(p[0] - q[0]) / l, (p[1] - q[1]) / l],
        low = -l / 2 - right,
        high = l / 2 + left;
      return (t: number, up: number): [number, number, number] => {
        const off = low + (high - low) * t;
        return [(p[0] + q[0]) / 2 + u[0] * off, (p[1] + q[1]) / 2 + u[1] * off, Math.max(p[2], q[2]) + up];
      };
    };
  const bow = (t: number) => EAVE + (RIDGE - EAVE) * Math.sin(Math.PI * t),
    ribs = [0, 0.14, 0.3, 0.44, 0.56, 0.7, 0.86, 1];
  for (let k = -HALF; k <= HALF; k += BAY) {
    const at = frame(k),
      next = frame(k + BAY);
    for (const t of [0, 1]) post(h, at(t, 0.3), 0.32, EAVE - 0.3);
    for (let i = 1; i < ribs.length; i += 1)
      block(h, at(ribs[i - 1], bow(ribs[i - 1]) - 0.34), at(ribs[i], bow(ribs[i]) - 0.34), 0.24, 0.34, OAK, DRY);
    if (k === HALF) break;
    for (let i = 1; i < ribs.length; i += 1) {
      if (i === 4) continue;
      const [t, u] = [ribs[i - 1], ribs[i]],
        p = (up: number) => [at(t, bow(t) + up), at(u, bow(u) + up), next(u, bow(u) + up), next(t, bow(t) + up)],
        x = [t * 14, u * 14];
      face(
        h,
        p(0.01),
        [
          [x[0], 0],
          [x[1], 0],
          [x[1], BAY],
          [x[0], BAY],
        ],
        OAK,
        DRY,
      );
      face(
        h,
        p(0.34).reverse(),
        [
          [x[0], k + BAY],
          [x[1], k + BAY],
          [x[1], k],
          [x[0], k],
        ],
        GREEN,
        DRY,
      );
      if (i === 3 || i === 5) {
        const e = i === 3 ? u : t;
        face(
          h,
          [at(e, bow(e)), next(e, bow(e)), next(e, bow(e) + 0.4), at(e, bow(e) + 0.4)],
          [
            [0, 0],
            [BAY, 0],
            [BAY, 0.4],
            [0, 0.4],
          ],
          OAK,
          DRY,
        );
      }
    }
    for (const t of [0, 1])
      face(
        h,
        [at(t, EAVE - 0.05), next(t, EAVE - 0.05), next(t, EAVE + 0.36), at(t, EAVE + 0.36)],
        [
          [0, 0],
          [BAY, 0],
          [BAY, 0.4],
          [0, 0.4],
        ],
        OAK,
        DRY,
      );
    for (const t of [0.14, 0.86])
      sheet(
        w,
        [at(t, bow(t) - 0.02), at(t + 0.012, bow(t) - 0.02), next(t + 0.012, bow(t) - 0.02), next(t, bow(t) - 0.02)],
        [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
        PART.lamp,
      );
  }
};
const boardOf = (name: string): THREE.Material => {
  const canvas = new OffscreenCanvas(512, 80),
    pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas for the station signs");
  pen.fillStyle = "#23262a";
  pen.fillRect(0, 0, 512, 80);
  pen.fillStyle = "#f3efe6";
  pen.font = "600 50px 'Helvetica Neue', Arial, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(name, 256, 43, 480);
  const map = oneDrawing(new THREE.CanvasTexture(canvas));
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.7,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.12,
  });
};
const solid = (w: Way): THREE.Mesh => {
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [
    ["position", w.at],
    ["normal", w.up],
    ["way", w.way],
  ] as const)
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(w.index);
  const m = new THREE.Mesh(g, paint);
  m.receiveShadow = true;
  return m;
};
export const track = (scene: THREE.Scene, book: Timetable, stations: Station[], edges: number[]) => {
  const lines = [book.path(0), book.path(1)],
    pieces: { group: THREE.Group; fine: THREE.Object3D[]; when: When; x: number; y: number }[] = [],
    open = (p: Path, s: number) => ![-DEEP, 0, DEEP].every((d) => spot(p, s + d).kind === TUNNEL);
  const keep = (
    w: Way,
    h: Heap,
    threads: number[],
    more: THREE.Object3D[],
    x: number,
    y: number,
    when: When = "both",
  ) => {
    const group = new THREE.Group(),
      fine: THREE.Object3D[] = [...more];
    if (w.index.length) group.add(solid(w));
    if (h.index.length) group.add(raise(h));
    if (threads.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(threads, 3));
      fine.push(new THREE.LineSegments(g, thread));
    }
    for (const f of fine) group.add(f);
    group.visible = false;
    scene.add(stands(group, true));
    pieces.push({ group, fine, when, x, y });
  };
  lines.forEach((path, k) => {
    for (let from = 0; from < path.long; from += CHUNK) {
      const w = fresh(),
        h = heap(),
        threads: number[] = [],
        to = Math.min(path.long, from + CHUNK);
      for (let s = from; s < to - 0.01; s += STEP)
        if (open(path, s) && open(path, Math.min(to, s + STEP)))
          strip(w, h, path, s, Math.min(to, s + STEP), lines[1 - k]);
      for (let s = from + 12; s < to; s += 24) if (spot(path, s).kind === BRIDGE) pier(h, path, s);
      if (!k)
        for (let s = Math.ceil(from / MAST) * MAST; s < to; s += MAST) {
          if (!open(path, s)) continue;
          const here = mast(w, path, lines[1], s);
          if (s + MAST < path.long && open(path, s + MAST)) {
            const p = point(path, s + MAST, 0, 0),
              q = nearest(lines[1], p[0], p[1]);
            wire(threads, here[0], p);
            wire(threads, here[1], point(lines[1], q.s, 0, 0));
          }
        }
      const mid = spot(path, (from + to) / 2);
      if (w.index.length) keep(w, h, threads, [], mid.x, mid.y);
    }
  });
  const [a] = lines;
  for (let k = 1, start = -1; k < a.kind.length; k += 1) {
    if (a.kind[k] === TUNNEL && a.kind[k - 1] !== TUNNEL) start = k;
    if (a.kind[k] === TUNNEL || a.kind[k - 1] !== TUNNEL || start < 0) continue;
    const from = a.far[start],
      to = a.far[k - 1],
      deep = Math.min(DEEP, (to - from) / 2);
    for (const [s, into] of [
      [from, 1],
      [to, -1],
    ] as const) {
      const w = fresh(),
        h = heap(),
        p = spot(a, s);
      mouth(
        w,
        h,
        a,
        lines[1],
        s - into * OUT,
        into,
        deep + OUT,
        stations.some((t) => Math.hypot(t.at[0] - p.x, t.at[1] - p.y) < 70) ? 7.5 : 2.6,
      );
      keep(w, h, [], [], p.x, p.y);
    }
  }
  for (const st of stations) {
    if (st.under) continue;
    const w = fresh(),
      h = heap(),
      old = { w: fresh(), h: heap() },
      hallway = { w: fresh(), h: heap() },
      signs: THREE.Object3D[] = [],
      board = boardOf(st.name),
      done = new Set<number>(),
      reach: [number, number] = [SPAN, SPAN];
    for (const p of st.platforms) {
      const s = nearest(a, st.at[0], st.at[1]).s,
        foot = Math.min(p.z - 0.8, spot(a, s).kind === BRIDGE ? p.z - 1.6 : lowAt(a, s) - 0.6);
      platform(
        w,
        h,
        p,
        foot,
        halls
          .filter((o) => o.name === st.name)
          .flatMap(wellsOf)
          .map((r) => r.map(([x, y]) => new THREE.Vector2(x, y))),
      );
    }
    for (const trip of book.trips.slice(0, 40))
      trip.stops.forEach((stop, k) => {
        if (done.has(stop) || book.stops[stop][2] !== st.name || !edges[stop]) return;
        done.add(stop);
        if (edges[stop] > 0) reach[trip.path] = edges[stop] + PLATFORM;
        const side = { path: book.path(trip.path), s: trip.dist[k], off: edges[stop] },
          way = Math.sign(side.off);
        for (const along of [-1.3, 1.3])
          post(
            hallway.h,
            point(side.path, side.s + along, side.off + way * 0.28, 3.4) as [number, number, number],
            0.06,
            2.3,
          );
        signs.push(roof(w, old.w, old.h, { path: book.path(trip.path), s: trip.dist[k], off: edges[stop] }, board));
      });
    hall(hallway.h, hallway.w, a, lines[1], nearest(a, st.at[0], st.at[1]).s, reach);
    keep(w, h, [], signs, st.at[0], st.at[1]);
    keep(old.w, old.h, [], [], st.at[0], st.at[1], "today");
    keep(hallway.w, hallway.h, [], [], st.at[0], st.at[1], "dream");
  }
  const step = (): void => {
    const { x: x0, y: y0, z: wide, w: into } = uni.uWave.value;
    thread.opacity = me.dream ? 0 : 0.4 - 0.2 * uni.uNight.value;
    for (const { group, fine, when, x, y } of pieces) {
      const away = Math.hypot(x - me.x, y - me.y) - CHUNK / 2,
        dream = Math.hypot(x - x0, y - y0) < wide - 22 === into > 0.5;
      group.visible = away < SEEN && shown(when, dream, past(x, y));
      for (const f of fine) f.visible = away < FINE;
    }
  };
  return { step, pieces };
};
