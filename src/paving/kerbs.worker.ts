import { laid, rounded } from "./lay.ts";
import { offSegment } from "../core/solid.ts";
import type { Plan } from "../contracts/paving.ts";
import { type Plate, plateAt, plateOf } from "./lift.ts";
import { facet } from "../bridge/drape.ts";
import { stoneShape } from "./stone.ts";
import { coordinates } from "./along.ts";
import { quarters, type Slim, slimmed, slimReady } from "./slim.ts";

interface Lens {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface Asked {
  key: string;
  turn: number;
  x0: number;
  y0: number;
  span: number;
  n: number;
  ground: Float32Array;
  drive: Lens | null;
  pave: Lens | null;
  kerb: number;
  crossings: Float32Array;
  tracks: Float32Array;
}

export interface Shape {
  index: Uint32Array;
  positions: Float32Array;
  uvs: Float32Array;
}

export interface Made {
  key: string;
  turn: number;
  plate: Plate;
  walks: Shape[];
  stone: Shape | null;
  walkTris: number;
  stoneTris: number;
  ms: number;
}

const SLAB = 3.984375,
  OVER = 0.004,
  SPLIT = 0.006,
  MEET = 0.8;

const sample = (map: Lens | null, { x0, y0, span }: Asked, x: number, y: number): number => {
  if (!map) return 0;
  const { data, width, height } = map,
    u = Math.max(0, Math.min(width - 1, ((x - x0) / span) * width - 0.5)),
    v = Math.max(0, Math.min(height - 1, ((y - y0) / span) * height - 0.5)),
    a = Math.floor(u),
    b = Math.floor(v),
    s = u - a,
    t = v - b,
    at = (p: number, q: number) => data[Math.min(height - 1, q) * width + Math.min(width - 1, p)] / 255;
  return (
    (at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t - 0.50196
  );
};

const distanceTo = (segments: Float32Array, x: number, y: number): number => {
  let least = Infinity;
  for (let k = 0; k < segments.length; k += 5) {
    const d = offSegment(segments, x, y, k) - segments[k + 4];
    if (d < least) least = d;
  }
  return least;
};

const fields = (ask: Asked) => {
  const road = (x: number, y: number) => sample(ask.drive, ask, x, y) * ask.kerb,
    paved = (x: number, y: number) => rounded((p, q) => sample(ask.pave, ask, p, q), x, y) * SLAB,
    walk = (x: number, y: number) => {
      const w = paved(x, y);
      return Math.min(Math.max(w, Math.min(w, road(x, y)) + MEET), distanceTo(ask.tracks, x, y));
    };
  return { road, walk };
};

const cornerGrids = (ask: Asked) => {
  const { x0, y0, span } = ask,
    { road, walk } = fields(ask),
    n = Math.round(span) + 1,
    R = new Float32Array(n * n),
    W = new Float32Array(n * n);
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) {
      R[y * n + x] = road(x0 + x, y0 + y);
      W[y * n + x] = walk(x0 + x, y0 + y);
    }
  return { n, R, W };
};

const refine = (tri: number[], height: (x: number, y: number) => number, depth = 0): number[][] => {
  const [ax, ay, bx, by, cx, cy] = tri,
    [ha, hb, hc] = [height(ax, ay), height(bx, by), height(cx, cy)],
    amid = height((ax + bx) / 2, (ay + by) / 2),
    bmid = height((bx + cx) / 2, (by + cy) / 2),
    cmid = height((cx + ax) / 2, (cy + ay) / 2),
    bad =
      Math.max(Math.abs(amid - (ha + hb) / 2), Math.abs(bmid - (hb + hc) / 2), Math.abs(cmid - (hc + ha) / 2)) > SPLIT;
  if (!bad || depth >= 4) return [[ax, ay, bx, by, cx, cy]];
  const abx = (ax + bx) / 2,
    aby = (ay + by) / 2,
    bcx = (bx + cx) / 2,
    bcy = (by + cy) / 2,
    cax = (cx + ax) / 2,
    cay = (cy + ay) / 2;
  return [
    ...refine([ax, ay, abx, aby, cax, cay], height, depth + 1),
    ...refine([abx, aby, bx, by, bcx, bcy], height, depth + 1),
    ...refine([cax, cay, bcx, bcy, cx, cy], height, depth + 1),
    ...refine([abx, aby, bcx, bcy, cax, cay], height, depth + 1),
  ];
};

export interface Mesh {
  x: number[];
  y: number[];
  key: Map<string, number>;
  tris: Set<string>;
  index: number[];
  edges: Map<string, { a: number; b: number; count: number; other: number }>;
}

const addTri = (mesh: Mesh, a: number, b: number, c: number): void => {
  mesh.index.push(a, b, c);
  for (const [u, v, w] of [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ]) {
    const key = u < v ? `${u},${v}` : `${v},${u}`,
      had = mesh.edges.get(key);
    if (had) had.count += 1;
    else mesh.edges.set(key, { a: u, b: v, count: 1, other: w });
    mesh.tris.add(key);
  }
};

const vertex = (mesh: Mesh, x: number, y: number): number => {
  const key = `${Math.round(x * 1000)},${Math.round(y * 1000)}`,
    had = mesh.key.get(key);
  if (had !== undefined) return had;
  const id = mesh.x.length;
  mesh.x.push(x);
  mesh.y.push(y);
  mesh.key.set(key, id);
  return id;
};

const pieces = (ask: Asked, corners: ReturnType<typeof cornerGrids>): number[] => {
  const { x0, y0, span } = ask,
    { road, walk } = fields(ask),
    at = (x: number, y: number): [number, number, number] => {
      const ix = Math.round(x - x0),
        iy = Math.round(y - y0),
        o = iy * corners.n + ix;
      return ix >= 0 && ix < corners.n && iy >= 0 && iy < corners.n
        ? [corners.R[o], corners.W[o], 0]
        : [road(x, y), walk(x, y), 0];
    },
    plan: Plan = {
      ground: "roads",
      districts: {
        all: [
          [x0 - span, y0 - span],
          [x0 + span * 2, y0 - span],
          [x0 + span * 2, y0 + span * 2],
          [x0 - span, y0 + span * 2],
        ],
      },
      rows: [{ district: "all", surface: "walk", pattern: "slab" }],
    };
  return laid(plan, x0, y0, span, at).get("slab") ?? [];
};

const emptyMesh = (): Mesh => ({ x: [], y: [], key: new Map(), tris: new Set(), index: [], edges: new Map() });
const walkMesh = (ask: Asked, height: (x: number, y: number) => number): Mesh => {
  const corners = cornerGrids(ask),
    flat = pieces(ask, corners),
    mesh = emptyMesh();
  for (let k = 0; k + 5 < flat.length; k += 6)
    for (const tri of refine(flat.slice(k, k + 6), height))
      addTri(mesh, vertex(mesh, tri[0], tri[1]), vertex(mesh, tri[2], tri[3]), vertex(mesh, tri[4], tri[5]));
  return mesh;
};

const meshOf = ({ index, positions }: Slim): Mesh => {
  const mesh = emptyMesh();
  for (let v = 0; v < positions.length; v += 3) vertex(mesh, positions[v], -positions[v + 2]);
  for (let k = 0; k < index.length; k += 3) addTri(mesh, index[k], index[k + 1], index[k + 2]);
  return mesh;
};
const walkShape = (
  mesh: Mesh,
  uvs: Float32Array,
  height: (x: number, y: number) => number,
  place: readonly [number, number, number],
): Slim | null => {
  const positions = new Float32Array(mesh.x.length * 3),
    own = new Float32Array(mesh.x.length * 2);
  mesh.x.forEach((x, v) => {
    positions.set([x, height(x, mesh.y[v]), -mesh.y[v]], v * 3);
  });
  mesh.index.forEach((v, k) => {
    own.set(uvs.subarray(k * 2, k * 2 + 2), v * 2);
  });
  return mesh.index.length ? slimmed({ index: mesh.index, positions, uvs: own }, place) : null;
};

const made = (ask: Asked): Made => {
  const t0 = performance.now(),
    { x0, y0, span, crossings } = ask,
    plate = plateOf(x0, y0, span, { ...fields(ask), crossing: (x, y) => distanceTo(crossings, x, y) }),
    base = (x: number, y: number) => facet(ask.ground, ask.n, x - x0, y - y0),
    top = (x: number, y: number) => base(x, y) + plateAt(plate, plate.lift, x, y) + OVER,
    mesh = walkMesh(ask, top),
    { kerbs } = stoneShape(mesh, fields(ask), { base, top }),
    walk = walkShape(mesh, coordinates(mesh, kerbs, fields(ask).road), top, [x0, y0, span]),
    stone = walk && stoneShape(meshOf(walk), fields(ask), { base, top }).shape;
  return {
    key: ask.key,
    turn: ask.turn,
    plate,
    walks: walk ? quarters(walk, [x0, y0, span]) : [],
    stone,
    walkTris: (walk?.index.length ?? 0) / 3,
    stoneTris: (stone?.index.length ?? 0) / 3,
    ms: performance.now() - t0,
  };
};

self.addEventListener("message", async ({ data: ask }: MessageEvent<Asked>) => {
  await slimReady;
  const out = made(ask),
    { walks, stone } = out;
  const transfer: Transferable[] = [out.plate.lift.buffer, out.plate.road.buffer];
  for (const walk of walks) transfer.push(walk.positions.buffer, walk.uvs.buffer, walk.index.buffer);
  if (stone) transfer.push(stone.positions.buffer, stone.uvs.buffer, stone.index.buffer);
  postMessage(out, { transfer });
});
