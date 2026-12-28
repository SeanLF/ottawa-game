import { BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, Vector3 } from "three";
import { TreeGenerator, type TreeGeneratorParameters } from "three/addons/generators/TreeGenerator.js";
import { hash } from "./chance.ts";
import rows from "./grown.json" with { type: "json" };
import type { Kind } from "./kinds.ts";

export interface Species {
  branches: Partial<TreeGeneratorParameters>;
  leaf: string;
  size: number[];
  spread: number;
  tilt: number;
  weep: number;
  evergreen: number;
}
interface Crown {
  tips: Vector3[];
  last: Vector3[];
  seed: number;
  size: number[];
  cards: number;
  alongCards: number;
  tilt: number;
  weep: number;
  evergreen: number;
}

export const species: Partial<Record<Kind, Species>> = rows;
export const seeds = [135, 381, 617] as const;
export const variantOf = (x: number, y: number) => Math.floor(hash(x * 2.7, y * 1.9) * seeds.length);

const link = (map: Map<number, Set<number>>, a: number, b: number) => {
  const next = map.get(a) ?? new Set<number>();
  next.add(b);
  map.set(a, next);
};
const sideOf = (wood: BufferGeometry) => {
  const index = wood.index!,
    side = new Map<number, Set<number>>();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    for (const [x, y] of [
      [a, b],
      [b, c],
      [c, a],
      [b, a],
      [c, b],
      [a, c],
    ])
      link(side, x, y);
  }
  return side;
};
const edgeOf = (wood: BufferGeometry) => {
  const index = wood.index!,
    edges = new Map<number, Set<number>>();
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j += 1) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3));
      if (edges.get(b)?.delete(a)) continue;
      link(edges, a, b);
    }
  }
  return edges;
};
const rimsOf = (wood: BufferGeometry, edges: Map<number, Set<number>>) => {
  const position = wood.attributes.position,
    rims: { center: Vector3; loop: number[] }[] = [];
  for (const first of [...edges.keys()].sort((a, b) => a - b)) {
    let next = first;
    const loop: number[] = [],
      center = new Vector3();
    while (edges.get(next)?.size) {
      loop.push(next);
      center.add(new Vector3().fromBufferAttribute(position, next));
      const around = edges.get(next)!;
      const end = around.values().next().value!;
      around.delete(end);
      next = end;
    }
    if (loop.length) rims.push({ center: center.divideScalar(loop.length), loop });
  }
  return rims;
};
const trailsOf = (wood: BufferGeometry, loop: number[], along: number, side: Map<number, Set<number>>) => {
  const position = wood.attributes.position,
    last: Vector3[] = [];
  let ring = new Set(loop);
  const visited = new Set(ring);
  for (let step = 0; step < along; step += 1) {
    const prev = new Set<number>();
    for (const k of ring) for (const nb of side.get(k) ?? []) if (!visited.has(nb)) prev.add(nb);
    if (!prev.size) break;
    const center = new Vector3();
    for (const k of prev) {
      center.add(new Vector3().fromBufferAttribute(position, k));
      visited.add(k);
    }
    last.push(center.divideScalar(prev.size));
    ring = prev;
  }
  return last;
};
const tipsOf = (wood: BufferGeometry, along: number) => {
  const edges = edgeOf(wood),
    side = sideOf(wood),
    rims = rimsOf(wood, edges),
    tips: Vector3[] = [],
    last: Vector3[] = [];
  for (const [i, rim] of rims.entries()) {
    if (i % 2 === 0) continue;
    tips.push(rim.center);
    last.push(...trailsOf(wood, rim.loop, along, side));
  }
  return { tips, last };
};

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const card = [
  [-0.5, -0.5, 0, 0, 0],
  [0, -0.5, 0.2, 0.5, 0],
  [0.5, -0.5, 0, 1, 0],
  [-0.5, 0.5, 0, 0, 1],
  [0, 0.5, 0.2, 0.5, 1],
  [0.5, 0.5, 0, 1, 1],
];
const faces = [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4];

const crownOf = ({ tips, last, seed, size: [small, large], cards, alongCards, tilt, weep, evergreen }: Crown) => {
  const p: number[] = [],
    uv: number[] = [],
    tones: number[] = [],
    indices: number[] = [],
    up = new Vector3(0, 1, 0),
    points = [...tips.map((at) => ({ at, cards })), ...last.map((at) => ({ at, cards: alongCards }))];
  for (const [i, point] of points.entries()) {
    for (let j = 0; j < point.cards; j += 1) {
      const tone = hash(i * 93 + seed, (j + 1) * 31),
        turn = (i * 0.7 + j) * GOLDEN + tone,
        lean = (hash(i + 1, j + seed) - 0.5) * tilt,
        size = small + (large - small) * tone,
        side = new Vector3(Math.cos(turn), 0, Math.sin(turn)),
        face = new Vector3().crossVectors(side, up),
        vertical = up.clone().applyAxisAngle(side, lean),
        normal = face.applyAxisAngle(side, lean),
        center = point.at
          .clone()
          .addScaledVector(side, size * 0.25)
          .addScaledVector(vertical, size * (tone - 0.5) * 0.7)
          .addScaledVector(up, -weep * size),
        first = p.length / 3;
      for (const [x, y, bend, u, v] of card) {
        p.push(
          ...center
            .clone()
            .addScaledVector(side, x * size)
            .addScaledVector(vertical, y * size)
            .addScaledVector(normal, bend * size)
            .toArray(),
        );
        uv.push(u, v);
        tones.push(0.5 + tone * 0.5, y + 0.5, tone + evergreen * 1.2);
      }
      indices.push(...faces.map((k) => first + k));
    }
  }
  const geometry = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(p, 3))
    .setAttribute("uv", new Float32BufferAttribute(uv, 2))
    .setAttribute("color", new Float32BufferAttribute(tones, 3))
    .setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

const barkUV = (wood: BufferGeometry) => {
  const p = wood.attributes.position,
    n = wood.attributes.normal,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) {
    uv[i * 2] = 0.5 + Math.atan2(n.getZ(i), n.getX(i)) / (Math.PI * 2);
    uv[i * 2 + 1] = (p.getY(i) + p.getX(i) + p.getZ(i)) * 0.3;
  }
  wood.setAttribute("uv", new Float32BufferAttribute(uv, 2));
};

const source = new MeshBasicMaterial();
export const grow = (row: Species, seed: number, level: "near" | "middle" | "light", wide: number) => {
  const close = level === "near",
    light = level === "light",
    generator = new TreeGenerator(source);
  generator.parameters = { ...row.branches, seed, levels: light ? 2 : close ? 3 : 2, radialSegments: close ? 5 : 4 };
  if (light) generator.setChildren([Math.min(row.branches.children?.[0] ?? 4, 4)]).setSectionLength(3);
  const wood = generator.build().geometry,
    cards = close ? 8 : light ? 2 : 4,
    along = close ? 2 : light ? 0 : 1,
    { tips, last } = tipsOf(wood, along),
    leaves = crownOf({
      tips,
      last,
      seed,
      size: row.size.map((s) => s * (close ? 1 : light ? 2.1 : 1.65)),
      cards,
      alongCards: Math.max(1, Math.round(cards * 0.4)),
      tilt: row.tilt,
      weep: row.weep,
      evergreen: row.evergreen,
    });
  barkUV(wood);
  leaves.computeBoundingBox();
  wood.computeBoundingBox();
  const low = Math.min(0, leaves.boundingBox!.min.y);
  if (low < 0) {
    leaves.translate(0, -low, 0);
    leaves.computeBoundingBox();
  }
  const box = leaves.boundingBox!.clone().union(wood.boundingBox!),
    xz = Math.max(-box.min.x, -box.min.z, box.max.x, box.max.z),
    height = box.max.y;
  for (const shape of [wood, leaves]) shape.scale((wide * row.spread) / xz, 1 / height, (wide * row.spread) / xz);
  return { wood, leaves };
};
