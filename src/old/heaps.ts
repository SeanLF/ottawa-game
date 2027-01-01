import { chance, grainNode } from "../core/chance.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  fwidth,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { box as shapeBox, join } from "../draw/shape.ts";
import { CELL, HALF, me } from "../core/core";
import { Surface } from "../draw/blocks/surface.ts";
import { barrier } from "../furniture/fences";
import type { Post, Topped } from "../core/room";
import { world } from "../core/world";
import type { Shape, Thing } from "./yards";
import set from "./yards.json";

type Tone = readonly [r: number, g: number, b: number];
type Height = (x: number, y: number) => number | null;
export interface Yard {
  no: number;
  rows: Map<Shape, { at: Float32Array; tone: Float32Array }>;
  posts: (Topped<Post> & { dream: boolean; live: () => boolean })[];
  fenced: (x: number, y: number, room: number) => Topped<Post>[];
}
const SHAPES = Object.keys(set.most) as Shape[],
  PAUSE = 250,
  PLAIN = 0,
  UPRIGHT = 1,
  ENDS = 2,
  HAY = 3,
  ACROSS = 4,
  SINK: Partial<Record<Shape, number>> = { cock: 0.08, stump: 0.06, barrel: 0.02 };
const MONTHS: Partial<Record<Shape, readonly number[]>> = { cock: [6, 9], bed: set.beds.months };
const inSeason = (shape: Shape): boolean => {
  const months = MONTHS[shape],
    { month } = world.get();
  return !months || (month >= months[0] && month <= months[1]);
};

const made = (g: THREE.BufferGeometry, tone: Tone, how = PLAIN): THREE.BufferGeometry => {
  const whole = g.index ? g.toNonIndexed() : g,
    n = whole.attributes.position.count;
  whole.deleteAttribute("uv");
  whole.setAttribute(
    "color",
    new THREE.BufferAttribute(
      Float32Array.from({ length: n * 3 }, (_, k) => tone[k % 3]),
      3,
    ),
  );
  return whole.setAttribute("made", new THREE.BufferAttribute(new Float32Array(n).fill(how), 1));
};
const box = ([w, h, d]: Tone, [x, y, z]: Tone, tone: Tone, how = PLAIN): THREE.BufferGeometry =>
  made(shapeBox([w, h, d], { at: [x, y, z] }), tone, how);
const turned = (
  line: readonly (readonly [r: number, y: number])[],
  sides: number,
  tone: Tone,
  how = PLAIN,
): THREE.BufferGeometry =>
  made(
    new THREE.LatheGeometry(
      line.map(([r, y]) => new THREE.Vector2(r, y)),
      sides,
    ),
    tone,
    how,
  );
const PLAINLY: Tone = [1, 1, 1],
  WORN: Tone = [0.82, 0.8, 0.78],
  picket = (x: number): THREE.BufferGeometry => {
    const w = 0.016,
      g = new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [
            [-w, 0.06],
            [w, 0.06],
            [w, 0.9],
            [-w, 0.06],
            [w, 0.9],
            [-w, 0.9],
            [-w, 0.9],
            [w, 0.9],
            [0, 1],
          ].flatMap(([u, y]) => [x + u, y, 0.03]),
          3,
        ),
      );
    g.computeVertexNormals();
    return made(g, PLAINLY);
  };
const pole = (y: number, z: number, r: number, tilt: number, tone: Tone): THREE.BufferGeometry =>
  made(new THREE.CylinderGeometry(r, r * 0.86, 1.1, 4, 1, true).rotateZ(Math.PI / 2 + tilt).translate(0, y, z), tone);
const stack = (): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 1, 1).translate(0, 0.5, 0),
    p = g.attributes.position;
  for (let k = 0; k < p.count; k += 1)
    if (p.getY(k) > 0.9) p.setY(k, 0.9 + 0.12 * chance(Math.round(p.getX(k) * 5), 3));
  g.computeVertexNormals();
  return made(g, PLAINLY, ENDS);
};
const shapes: Record<Shape, () => THREE.BufferGeometry> = {
  boards: () =>
    join([
      box([1, 0.98, 0.026], [0, 0.51, 0], PLAINLY, UPRIGHT),
      box([1, 0.055, 0.05], [0, 0.22, -0.04], WORN),
      box([1, 0.055, 0.05], [0, 0.8, -0.04], WORN),
      box([0.045, 0.94, 0.1], [-0.5, 0.47, -0.07], WORN),
    ]),
  pickets: () =>
    join([
      ...Array.from({ length: 13 }, (_, k) => picket((k + 0.5) / 13 - 0.5)),
      ...[0.26, 0.76].map((y) => box([1, 0.07, 0.035], [0, y, 0], WORN)),
      box([0.042, 0.98, 0.1], [-0.5, 0.49, -0.02], WORN),
    ]),
  rails: () =>
    join(
      [
        [0.1, 0.03, 0.056, 0.02],
        [0.31, -0.03, 0.05, -0.025],
        [0.52, 0.03, 0.054, 0.03],
        [0.73, -0.02, 0.048, -0.015],
        [0.94, 0.02, 0.058, 0.02],
      ].map(([y, z, r, tilt], k) => pole(y, z, r, tilt, k % 2 ? WORN : PLAINLY)),
    ),
  wood: stack,
  bed: () =>
    join([
      box([1, 0.14, 0.6], [0, 0.04, 0], [0.115, 0.082, 0.055], HAY),
      ...Array.from({ length: 7 }, (_, k) =>
        made(
          new THREE.SphereGeometry(1, 5, 2, k, Math.PI * 2, 0, Math.PI / 2)
            .scale(0.052, 0.2 + 0.07 * chance(k, 2), 0.2)
            .translate((k + 0.5) / 7 - 0.5, 0.08, 0.06 * (chance(k, 5) - 0.5)),
          k % 3 === 1 ? [0.14, 0.2, 0.055] : [0.085, 0.15, 0.06],
          HAY,
        ),
      ),
    ]),
  path: () => box([1, 0.07, 1], [0, 0.02, 0], PLAINLY, ACROSS),
  barrel: () =>
    join([
      turned(
        [
          [0.42, 0],
          [0.5, 0.5],
          [0.43, 1],
          [0.37, 1],
        ],
        9,
        PLAINLY,
        HAY,
      ),
      turned(
        [
          [0.37, 0.9],
          [0, 0.9],
        ],
        9,
        [0.12, 0.14, 0.16],
      ),
    ]),
  cock: () =>
    turned(
      [
        [0.44, 0],
        [0.5, 0.13],
        [0.46, 0.4],
        [0.3, 0.74],
        [0.12, 0.95],
        [0, 1],
      ],
      10,
      PLAINLY,
      HAY,
    ),
  stump: () =>
    join([
      turned(
        [
          [0.62, 0],
          [0.44, 0.3],
          [0.4, 1],
        ],
        8,
        [0.62, 0.56, 0.5],
        HAY,
      ),
      turned(
        [
          [0.4, 1],
          [0, 1.02],
        ],
        8,
        [1.7, 1.5, 1.15],
      ),
    ]),
};
const TONES: Record<Shape, (s: number) => Tone> = {
  boards: (s) => (s < 0.12 ? [0.55, 0.53, 0.47] : s < 0.6 ? [0.235, 0.21, 0.175] : [0.3, 0.245, 0.18]),
  pickets: (s) => (s < 0.62 ? [0.62, 0.61, 0.55] : [0.27, 0.245, 0.205]),
  rails: (s) => [0.225 + 0.06 * s, 0.205 + 0.05 * s, 0.172 + 0.035 * s],
  wood: () => [1, 1, 1],
  bed: () => [1, 1, 1],
  path: (s) => [0.27 + 0.06 * s, 0.235 + 0.05 * s, 0.185 + 0.03 * s],
  barrel: (s) => [0.19 + 0.06 * s, 0.135 + 0.04 * s, 0.085],
  cock: (s) => [0.43 + 0.06 * s, 0.355 + 0.04 * s, 0.17],
  stump: (s) => [0.19 + 0.05 * s, 0.165 + 0.04 * s, 0.13],
};
let count = 0;
export const raised = (things: readonly Thing[], height: Height): Yard => {
  const lists = new Map<Shape, number[]>(),
    hues = new Map<Shape, number[]>(),
    wall = barrier(),
    posts: Yard["posts"] = [];
  for (const { shape, a, b, tall, deep, seed } of things) {
    const round = set.most[shape] !== undefined && (shape === "cock" || shape === "stump" || shape === "barrel"),
      mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      za = height(...(round ? ([mx, my] as const) : a)),
      zb = round ? za : height(...b);
    if (za === null || zb === null) continue;
    const ex = b[0] - a[0],
      ey = b[1] - a[1],
      l = Math.hypot(ex, ey),
      at = lists.get(shape) ?? [],
      hue = hues.get(shape) ?? [],
      [r, g, blue] = TONES[shape](chance(seed, 61)),
      own = 0.93 + 0.14 * chance(mx, my);
    at.push(
      ex,
      zb - za,
      -ey,
      0,
      0,
      tall,
      0,
      0,
      (ey / l) * deep,
      0,
      (ex / l) * deep,
      0,
      mx,
      (za + zb) / 2 - (SINK[shape] ?? 0),
      -my,
      1,
    );
    hue.push(r * own, g * own, blue * own);
    lists.set(shape, at);
    hues.set(shape, hue);
    if (round) posts.push({ x: mx, y: my, r: l / 2, low: true, tall, dream: false, live: () => inSeason(shape) });
    else if (shape !== "path" && shape !== "bed")
      wall.add(
        [
          [a[0], a[1]],
          [b[0], b[1]],
        ],
        tall,
      );
  }
  return {
    no: (count += 1),
    rows: new Map(
      [...lists].map(([shape, at]) => [
        shape,
        { at: Float32Array.from(at), tone: Float32Array.from(hues.get(shape) ?? []) },
      ]),
    ),
    posts,
    fenced: wall.posts,
  };
};
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const hash = (p: V2): F => grainNode(p),
  noise = (p: V2): F => (mx_noise_float(p) as unknown as F).mul(0.5).add(0.5);
const endTone = (q: V2, ownX: F, face: V3): V3 => {
  const nearY = smoothstep(0.25, 0.8, fwidth(q.x).max(fwidth(q.y))).oneMinus(),
    qx = q.x.add(q.y.floor().mod(2).mul(0.5)).add(ownX.mul(31)),
    id = vec2(qx.floor(), q.y.floor()),
    oneEnd = hash(id),
    twoEnd = hash(id.add(5)),
    cEnd = vec2(qx.fract(), q.y.fract()).sub(0.5),
    farEnd = cEnd.add(vec2(oneEnd, twoEnd).sub(0.5).mul(0.14)).length().div(twoEnd.mul(0.12).add(0.4)),
    dotEnd = cEnd.dot(vec2(twoEnd.mul(6.28).cos(), twoEnd.mul(6.28).sin())).abs(),
    split = step(0.45, oneEnd).mul(smoothstep(0.02, 0.05, dotEnd).oneMinus()),
    cutBase = mix(vec3(0.4, 0.29, 0.165), vec3(0.26, 0.215, 0.16), oneEnd)
      .mul(sin(farEnd.mul(24)).mul(0.14).add(0.86))
      .mul(split.mul(0.5).oneMinus()),
    cutCol = mix(
      mix(cutBase, vec3(0.1, 0.075, 0.055), smoothstep(0.84, 0.94, farEnd)),
      vec3(0.018, 0.015, 0.012),
      smoothstep(1.0, 1.12, farEnd),
    ),
    barkX = q.x.add(ownX.mul(31)),
    barkY = barkX.fract().sub(0.5).abs(),
    barkCol = mix(
      vec3(0.155, 0.125, 0.095),
      vec3(0.19, 0.15, 0.11)
        .mul(
          hash(vec2(barkX.floor(), float(3)))
            .mul(0.6)
            .add(0.7),
        )
        .mul(smoothstep(0.32, 0.5, barkY).mul(0.8).oneMinus()),
      nearY,
    );
  return mix(mix(vec3(0.225, 0.17, 0.11), cutCol, nearY), barkCol, step(0.5, face.z.abs())) as unknown as V3;
};
const material = () =>
  new Surface(
    "old yard",
    () => {
      const made = varying(attribute<"float">("made", "float")) as unknown as F,
        ink = varying(attribute<"vec3">("color", "vec3").mul(attribute<"vec3">("tone", "vec3"))) as unknown as V3,
        size = varying(attribute<"vec4">("size", "vec4")) as unknown as Node<"vec4">,
        scale = size.xyz as unknown as V3,
        ownX = size.w as unknown as F,
        scaleY = scale.y,
        span = varying(positionGeometry.mul(scale)) as unknown as V3,
        face = varying(normalGeometry) as unknown as V3,
        grainY = noise(vec2(span.x.mul(17).add(ownX.mul(90)), span.y.mul(1.7))),
        rowY = span.x.div(made.greaterThan(3.5).select(float(0.21), float(0.18))).add(ownX.mul(61)),
        softY = fwidth(rowY),
        closeY = smoothstep(0.25, 0.8, softY).oneMinus(),
        oneY = hash(vec2(rowY.floor(), float(7))),
        fY = rowY.fract().sub(0.5).abs(),
        plank = mix(float(1), oneY.mul(0.5).add(0.74).mul(grainY.mul(0.32).add(0.84)), closeY).mul(
          closeY
            .mul(smoothstep(0.455, 0.485, fY))
            .mul(0.72)
            .oneMinus(),
        ),
        foot = mix(float(0.66), float(1), smoothstep(0.02, 0.4, span.y.add(grainY.mul(0.12)))),
        plain = grainY.mul(0.28).add(0.86),
        discard = made
          .lessThan(1.5)
          .and(closeY.greaterThan(0.5))
          .and(span.y.greaterThan(scaleY.mul(oneY.mul(oneY).mul(0.055).oneMinus()))),
        q = span.xy.div(0.145),
        mixedEnd = endTone(q, ownX, face),
        hay = noise(vec2(span.x.add(span.z).mul(9).add(ownX.mul(40)), span.y.mul(4).add(span.x.mul(3))))
          .mul(0.34)
          .add(0.7)
          .add(noise(span.xz.mul(23).add(span.y.mul(17))).mul(0.3)),
        planked = made.lessThan(1.5).select(foot, float(1)).mul(plank),
        colour = made.lessThan(0.5).select(
          ink.mul(plain),
          made
            .lessThan(1.5)
            .or(made.greaterThan(3.5))
            .select(ink.mul(planked), made.lessThan(2.5).select(ink.mul(mixedEnd), ink.mul(hay))),
        ) as unknown as V3;
      return {
        look: "piece",
        pixel: colour,
        rough: float(0.93),
        hole: discard.select(float(0), float(1)),
      };
    },
    THREE.DoubleSide,
  );

const sizeOf = (at: ArrayLike<number>, o: number): [x: number, y: number, z: number, own: number] => {
  const own = at[o + 12] * 0.731 + at[o + 14] * 0.317;
  return [
    Math.hypot(at[o], at[o + 1], at[o + 2]),
    Math.hypot(at[o + 4], at[o + 5], at[o + 6]),
    Math.hypot(at[o + 8], at[o + 9], at[o + 10]),
    own - Math.floor(own),
  ];
};

export const heaps = (scene: THREE.Scene, blocks: ReadonlyMap<string, { i: number; j: number; yard: Yard | null }>) => {
  const group = new THREE.Group(),
    skin = material();
  const meshes = SHAPES.map((shape) => {
    const g = shapes[shape](),
      tint = new THREE.InstancedBufferAttribute(new Float32Array(set.most[shape] * 3), 3),
      size = new THREE.InstancedBufferAttribute(new Float32Array(set.most[shape] * 4), 4),
      m = new THREE.InstancedMesh(g.setAttribute("tone", tint).setAttribute("size", size), skin, set.most[shape]);
    Object.assign(m, {
      name: `old ${shape}`,
      count: 0,
      visible: false,
      receiveShadow: true,
      castShadow: shape !== "path" && shape !== "bed",
    });
    group.add(m);
    return { shape, m, tint, size };
  });
  group.name = "old yards";
  scene.add(group);
  let due = 0,
    seen = "";
  return {
    step: (now: number): void => {
      group.visible = true;
      if (now < due) return;
      due = now + PAUSE;
      const near = [...blocks.values()].flatMap(({ i, j, yard }) => {
          const far = Math.hypot(i * CELL + HALF - me.x, j * CELL + HALF - me.y);
          return yard && far < set.reach + HALF ? [{ yard, far }] : [];
        }),
        name = near
          .map(({ yard }) => yard.no)
          .sort()
          .join(" ");
      for (const { shape, m } of meshes) m.visible = m.count > 0 && inSeason(shape);
      if (name === seen) return;
      seen = name;
      near.sort((a, b) => a.far - b.far);
      for (const { shape, m, tint, size } of meshes) {
        let n = 0;
        for (const { yard } of near) {
          const row = yard.rows.get(shape);
          if (!row) continue;
          const some = Math.min(row.at.length / 16, set.most[shape] - n);
          (m.instanceMatrix.array as Float32Array).set(row.at.subarray(0, some * 16), n * 16);
          (tint.array as Float32Array).set(row.tone.subarray(0, some * 3), n * 3);
          n += some;
        }
        for (let k = 0; k < n; k += 1) size.setXYZW(k, ...sizeOf(m.instanceMatrix.array, k * 16));
        size.needsUpdate = true;
        m.count = n;
        m.visible = n > 0 && inSeason(shape);
        m.instanceMatrix.needsUpdate = true;
        if (n) m.computeBoundingSphere();
        tint.needsUpdate = true;
      }
    },
    clear: (): void => {
      group.visible = false;
      seen = "";
      for (const { m } of meshes) m.count = 0;
    },
  };
};
