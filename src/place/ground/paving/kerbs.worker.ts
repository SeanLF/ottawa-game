import type { Plan } from "../../../base/contracts/paving.ts";
import { offSegment } from "../../../base/core/solid-volume.ts";
import { facet } from "../bridges/ribbon-geometry.ts";
import { laid, rounded } from "./kerb-contours.ts";
import { liftRule, type Plate, plateAt, plateOf } from "./kerb-height.ts";
import { kerbEdges, stoneShape } from "./kerb-stones.ts";
import { emptyMesh, type Mesh, meshOf, vertex } from "./mesh.ts";
import { quarters, type Slim, slimmed, slimReady } from "./mesh-simplify.ts";
import { coordinates } from "./path-coordinates.ts";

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
    right = Math.min(width - 1, a + 1),
    row = b * width,
    next = Math.min(height - 1, b + 1) * width;
  return (
    ((data[row + a] / 255) * (1 - s) + (data[row + right] / 255) * s) * (1 - t) +
    ((data[next + a] / 255) * (1 - s) + (data[next + right] / 255) * s) * t -
    0.50196
  );
};

const distanceTo = (segments: Float32Array, x: number, y: number, least: number): number => {
  for (let k = 0; k < segments.length; k += 5) {
    const reach = least + segments[k + 4];
    if (
      reach < 0 ||
      x + reach < Math.min(segments[k], segments[k + 2]) ||
      x - reach > Math.max(segments[k], segments[k + 2]) ||
      y + reach < Math.min(segments[k + 1], segments[k + 3]) ||
      y - reach > Math.max(segments[k + 1], segments[k + 3])
    )
      continue;
    const d = offSegment(segments, x, y, k) - segments[k + 4];
    if (d < least) least = d;
  }
  return least;
};

const fields = (ask: Asked) => {
  const road = (x: number, y: number) => sample(ask.drive, ask, x, y) * ask.kerb,
    pave = (x: number, y: number) => sample(ask.pave, ask, x, y),
    walk = (x: number, y: number) => {
      const w = rounded(pave, x, y) * SLAB;
      return distanceTo(ask.tracks, x, y, Math.max(w, Math.min(w, road(x, y)) + MEET));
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

const LEVELS = 4,
  stackSize = 3 * (LEVELS + 1),
  stack = { x: new Float64Array(stackSize), y: new Float64Array(stackSize), h: new Float64Array(stackSize) };

const walkMesh = (ask: Asked, height: (x: number, y: number) => number): Mesh => {
  const corners = cornerGrids(ask),
    flat = pieces(ask, corners),
    mesh = emptyMesh(),
    { x, y, h } = stack,
    point = (i: number, px: number, py: number) => {
      x[i] = px;
      y[i] = py;
      h[i] = height(px, py);
    },
    mid = (i: number, a: number, b: number) => {
      point(i, (x[a] + x[b]) / 2, (y[a] + y[b]) / 2);
      return Math.abs(h[i] - (h[a] + h[b]) / 2);
    },
    id = (i: number) => vertex(mesh, x[i], y[i]),
    refine = (a: number, b: number, c: number, depth: number): void => {
      if (depth < LEVELS) {
        const ab = 3 * (depth + 1),
          bc = ab + 1,
          ca = ab + 2;
        if (Math.max(mid(ab, a, b), mid(bc, b, c), mid(ca, c, a)) > SPLIT) {
          refine(a, ab, ca, depth + 1);
          refine(ab, b, bc, depth + 1);
          refine(ca, bc, c, depth + 1);
          refine(ab, bc, ca, depth + 1);
          return;
        }
      }
      mesh.index.push(id(a), id(b), id(c));
    };
  for (let k = 0; k < flat.length; k += 6) {
    point(0, flat[k], flat[k + 1]);
    point(1, flat[k + 2], flat[k + 3]);
    point(2, flat[k + 4], flat[k + 5]);
    refine(0, 1, 2, 0);
  }
  return mesh;
};

const walkShape = (
  mesh: Mesh,
  uvs: Float32Array,
  height: (x: number, y: number) => number,
  place: readonly [number, number, number],
): Slim | null => {
  const positions = new Float32Array(mesh.x.length * 3);
  mesh.x.forEach((x, v) => {
    positions[v * 3] = x;
    positions[v * 3 + 1] = height(x, mesh.y[v]);
    positions[v * 3 + 2] = -mesh.y[v];
  });
  return mesh.index.length ? slimmed({ index: mesh.index, positions, uvs }, place) : null;
};

const made = (ask: Asked): Made => {
  const t0 = performance.now(),
    { x0, y0, span, crossings } = ask,
    field = fields(ask),
    plate = plateOf(x0, y0, span, { ...field, crossing: (x, y) => distanceTo(crossings, x, y, liftRule.ramp) }),
    base = (x: number, y: number) => facet(ask.ground, ask.n, x - x0, y - y0),
    top = (x: number, y: number) => base(x, y) + plateAt(plate, plate.lift, x, y) + OVER,
    mesh = walkMesh(ask, top),
    { road } = field,
    kerbs = kerbEdges(mesh, road),
    walk = walkShape(mesh, coordinates(mesh, kerbs, road), top, [x0, y0, span]),
    stone = walk && stoneShape(meshOf(walk), road, { base, top });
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
