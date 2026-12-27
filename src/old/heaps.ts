import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CELL, HALF, me, patch } from "../core/core";
import { barrier } from "../furniture/fences";
import { roll } from "../houses/learn";
import type { Post } from "../core/room";
import { world } from "../core/world";
import type { Shape, Thing } from "./yards";
import set from "./yards.json";

type Tone = readonly [r: number, g: number, b: number];
type Height = (x: number, y: number) => number | null;
/** The things of one block, ready to draw, and what of them stops him. */
export interface Yard {
  /** Tells a yard made again from the one before it. */ no: number;
  rows: Map<Shape, { at: Float32Array; tone: Float32Array }>;
  posts: (Post & { dream: boolean; live: () => boolean })[];
  fenced: (x: number, y: number, room: number) => Post[];
}
const SHAPES = Object.keys(set.most) as Shape[],
  PAUSE = 250,
  PLAIN = 0,
  UPRIGHT = 1,
  ENDS = 2,
  HAY = 3,
  ACROSS = 4,
  SINK: Partial<Record<Shape, number>> = { cock: 0.08, stump: 0.06, barrel: 0.02 };
/** Haymaking and what grows in a garden have their months. */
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
  made(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tone, how);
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
/** A length of wood along x, four sides and no ends. */
const pole = (y: number, z: number, r: number, tilt: number, tone: Tone): THREE.BufferGeometry =>
  made(new THREE.CylinderGeometry(r, r * 0.86, 1.1, 4, 1, true).rotateZ(Math.PI / 2 + tilt).translate(0, y, z), tone);
const stack = (): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 1, 1).translate(0, 0.5, 0),
    p = g.attributes.position;
  for (let k = 0; k < p.count; k += 1) if (p.getY(k) > 0.9) p.setY(k, 0.9 + 0.12 * roll(Math.round(p.getX(k) * 5), 3));
  g.computeVertexNormals();
  return made(g, PLAINLY, ENDS);
};
/** Each shape is one metre long along x and as high as its matrix says. */
const shapes: Record<Shape, () => THREE.BufferGeometry> = {
  boards: () =>
    mergeGeometries([
      box([1, 0.98, 0.026], [0, 0.51, 0], PLAINLY, UPRIGHT),
      box([1, 0.055, 0.05], [0, 0.22, -0.04], WORN),
      box([1, 0.055, 0.05], [0, 0.8, -0.04], WORN),
      box([0.045, 0.94, 0.1], [-0.5, 0.47, -0.07], WORN),
    ]),
  pickets: () =>
    mergeGeometries([
      ...Array.from({ length: 13 }, (_, k) => picket((k + 0.5) / 13 - 0.5)),
      ...[0.26, 0.76].map((y) => box([1, 0.07, 0.035], [0, y, 0], WORN)),
      box([0.042, 0.98, 0.1], [-0.5, 0.49, -0.02], WORN),
    ]),
  rails: () =>
    mergeGeometries(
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
    mergeGeometries([
      box([1, 0.14, 0.6], [0, 0.04, 0], [0.115, 0.082, 0.055], HAY),
      ...Array.from({ length: 7 }, (_, k) =>
        made(
          new THREE.SphereGeometry(1, 5, 2, k, Math.PI * 2, 0, Math.PI / 2)
            .scale(0.052, 0.2 + 0.07 * roll(k, 2), 0.2)
            .translate((k + 0.5) / 7 - 0.5, 0.08, 0.06 * (roll(k, 5) - 0.5)),
          k % 3 === 1 ? [0.14, 0.2, 0.055] : [0.085, 0.15, 0.06],
          HAY,
        ),
      ),
    ]),
  path: () => box([1, 0.07, 1], [0, 0.02, 0], PLAINLY, ACROSS),
  barrel: () =>
    mergeGeometries([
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
    mergeGeometries([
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
/** Gives the things of a block their height. What has no ground under it stays away. */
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
      [r, g, blue] = TONES[shape](roll(seed, 61)),
      own = 0.93 + 0.14 * roll(mx, my);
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
    if (round) posts.push({ x: mx, y: my, r: l / 2, low: true, dream: false, live: () => inSeason(shape) });
    else if (shape !== "path" && shape !== "bed")
      wall.add([
        [a[0], a[1]],
        [b[0], b[1]],
      ]);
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
const material = (): THREE.MeshStandardMaterial =>
  patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, side: THREE.DoubleSide }),
    "old-yard",
    "attribute float made; varying float vMade; varying vec3 vSpan; varying vec3 vFace; varying vec2 vOwn;",
    "vMade = made; vSpan = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vFace = normal; vOwn = vec2(fract(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.317), length(instanceMatrix[1].xyz));",
    "varying float vMade; varying vec3 vSpan; varying vec3 vFace; varying vec2 vOwn;",
    { color_fragment: LOOK },
  );
/** Upright boards with uneven tops, the ends of stacked stove wood, hay and earth, and boards laid across a path. From afar each turns into its mean. */
const LOOK = `
float grainY = noise2(vec2(vSpan.x * 17.0 + vOwn.x * 90.0, vSpan.y * 1.7)), rowY = vSpan.x / (vMade > 3.5 ? 0.21 : 0.18) + vOwn.x * 61.0, softY = fwidth(rowY), closeY = 1.0 - smoothstep(0.25, 0.8, softY);
if (vMade < 0.5) diffuseColor.rgb *= 0.86 + 0.28 * grainY;
else if (vMade < 1.5 || vMade > 3.5) {
  float oneY = hash2(vec2(floor(rowY), 7.0)), fY = abs(fract(rowY) - 0.5);
  if (vMade < 1.5 && closeY > 0.5 && vSpan.y > vOwn.y * (1.0 - 0.055 * oneY * oneY)) discard;
  diffuseColor.rgb *= mix(1.0, (0.74 + 0.5 * oneY) * (0.84 + 0.32 * grainY), closeY) * (1.0 - 0.72 * closeY * smoothstep(0.455 - softY, 0.485, fY));
  if (vMade < 1.5) diffuseColor.rgb *= mix(0.66, 1.0, smoothstep(0.02, 0.4, vSpan.y + 0.12 * grainY));
} else if (vMade < 2.5) {
  vec2 qY = vSpan.xy / 0.145; float nearY = 1.0 - smoothstep(0.25, 0.8, max(fwidth(qY.x), fwidth(qY.y)));
  if (abs(vFace.z) > 0.5) { qY.x += 0.5 * mod(floor(qY.y), 2.0) + vOwn.x * 31.0; vec2 idY = floor(qY), cY = fract(qY) - 0.5; float oneY = hash2(idY), twoY = hash2(idY + 5.0), farY = length(cY + 0.14 * (vec2(oneY, twoY) - 0.5)) / (0.40 + 0.12 * twoY), split = step(0.45, oneY) * (1.0 - smoothstep(0.02, 0.05, abs(dot(cY, vec2(cos(twoY * 6.28), sin(twoY * 6.28))))));
    vec3 cutY = mix(vec3(0.40, 0.29, 0.165), vec3(0.26, 0.215, 0.16), oneY) * (0.86 + 0.14 * sin(farY * 24.0)) * (1.0 - 0.5 * split); cutY = mix(cutY, vec3(0.10, 0.075, 0.055), smoothstep(0.84, 0.94, farY)); cutY = mix(cutY, vec3(0.018, 0.015, 0.012), smoothstep(1.0, 1.12, farY));
    diffuseColor.rgb *= mix(vec3(0.225, 0.17, 0.11), cutY, nearY); }
  else { float barkY = abs(fract(qY.x + vOwn.x * 31.0) - 0.5); diffuseColor.rgb *= mix(vec3(0.155, 0.125, 0.095), vec3(0.19, 0.15, 0.11) * (0.7 + 0.6 * hash2(vec2(floor(qY.x + vOwn.x * 31.0), 3.0))) * (1.0 - 0.8 * smoothstep(0.32, 0.5, barkY)), nearY); }
} else diffuseColor.rgb *= 0.70 + 0.34 * noise2(vec2((vSpan.x + vSpan.z) * 9.0 + vOwn.x * 40.0, vSpan.y * 4.0 + vSpan.x * 3.0)) + 0.30 * noise2(vSpan.xz * 23.0 + vSpan.y * 17.0);`;

/** Draws the yards of the blocks near him. Its lists change only when he comes to another block, or one gets its yards. */
export const heaps = (scene: THREE.Scene, blocks: ReadonlyMap<string, { i: number; j: number; yard: Yard | null }>) => {
  const group = new THREE.Group(),
    skin = material();
  const meshes = SHAPES.map((shape) => {
    const m = new THREE.InstancedMesh(shapes[shape](), skin, set.most[shape]);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(set.most[shape] * 3), 3);
    Object.assign(m, {
      name: `old ${shape}`,
      count: 0,
      visible: false,
      frustumCulled: false,
      receiveShadow: true,
      castShadow: shape !== "path" && shape !== "bed",
    });
    group.add(m);
    return { shape, m };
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
      for (const { shape, m } of meshes) {
        let n = 0;
        for (const { yard } of near) {
          const row = yard.rows.get(shape);
          if (!row) continue;
          const some = Math.min(row.at.length / 16, set.most[shape] - n);
          (m.instanceMatrix.array as Float32Array).set(row.at.subarray(0, some * 16), n * 16);
          (m.instanceColor!.array as Float32Array).set(row.tone.subarray(0, some * 3), n * 3);
          n += some;
        }
        m.count = n;
        m.visible = n > 0 && inSeason(shape);
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      }
    },
    clear: (): void => {
      group.visible = false;
      seen = "";
      for (const { m } of meshes) m.count = 0;
    },
  };
};
