import { statSync, writeFileSync } from "node:fs";
import { type BufferGeometry, Matrix4, Quaternion, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { slim, writer } from "../../../tools/models/glb.ts";
import { io } from "../../life/people/gltf-source.ts";
import { KIND } from "../../life/people/shapes.ts";
import {
  coat,
  engine,
  FRONT,
  frame,
  HEAD,
  LEANT,
  lens,
  lines,
  plate,
  R,
  RAKE,
  REAR,
  seat,
  steered,
  tail,
  wheel,
} from "./bicycle-model.ts";
import { tinted } from "./mesh-helpers.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  TURNED = 0.42,
  GOALS = { near: 14000, far: 1100 },
  SHINES = KIND.glass;
const shift = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z),
  axis = new Vector3(-Math.sin(RAKE), Math.cos(RAKE), 0),
  steer = shift(...HEAD)
    .multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromAxisAngle(axis, TURNED)))
    .multiply(shift(-HEAD[0], -HEAD[1], 0)),
  still = new Matrix4();
const motor = engine(),
  tubes = frame(true),
  front = steered(),
  ahead = wheel(0.047),
  behind = wheel(0.058),
  rolls = shift(REAR, R, 0),
  leads = steer.clone().multiply(shift(FRONT, R, 0));
const parts: [BufferGeometry[], number, Matrix4][] = [
  [[...motor.dull, ...tubes.dull, seat(), plate()], KIND.plain, still],
  [[...motor.bright, ...tubes.bright, tinted(tail(), 0x7a1510)], SHINES, still],
  [[coat()], KIND.paint, still],
  [[lines()], KIND.plain, still],
  [front.dull, KIND.plain, steer],
  [[...front.bright, tinted(lens(), 0xf4ead2)], SHINES, steer],
  [[ahead.dull], KIND.plain, leads],
  [[ahead.bright], SHINES, leads],
  [[behind.dull], KIND.plain, rolls],
  [[behind.bright], SHINES, rolls],
];
const stood = new Matrix4().makeRotationY(-Math.PI / 2).multiply(new Matrix4().makeRotationX(-LEANT));
const at: number[] = [],
  up: number[] = [],
  tone: number[] = [],
  index: number[] = [];
for (const [all, kind, m] of parts) {
  const g = mergeVertices(
      mergeGeometries(
        all.map((one) => {
          const own = one.index ? one.toNonIndexed() : one.clone();
          own.deleteAttribute("uv");
          return own;
        }),
      ),
      2e-4,
    )
      .applyMatrix4(m)
      .applyMatrix4(stood),
    base = at.length / 3,
    { position, normal, color } = g.attributes;
  for (let k = 0; k < position.count; k += 1) {
    at.push(position.getX(k), position.getY(k), position.getZ(k));
    up.push(normal.getX(k), normal.getY(k), normal.getZ(k));
    tone.push(...[color.getX(k), color.getY(k), color.getZ(k)].map((c) => Math.round(c * 255)), kind);
  }
  const ownIndex = g.index;
  if (!ownIndex) throw new Error("no index");
  for (const k of ownIndex.array) index.push(base + k);
}
const P = new Float32Array(at),
  N = new Float32Array(up),
  attr = new Float32Array((at.length / 3) * 7),
  told = [],
  range = [0, 1, 2].map((q) =>
    at.reduce(
      ([low, high], v, k) => (k % 3 === q ? [Math.min(low, v), Math.max(high, v)] : [low, high]),
      [Infinity, -Infinity],
    ),
  );
for (let k = 0; k < at.length / 3; k += 1)
  attr.set([up[k * 3], up[k * 3 + 1], up[k * 3 + 2], ...tone.slice(k * 4, k * 4 + 4).map((v) => v / 255)], k * 7);
for (const [level, goal] of Object.entries(GOALS)) {
  const own = slim(
      new Uint32Array(index),
      P,
      attr,
      7,
      [0.1, 0.1, 0.1, 0.4, 0.4, 0.4, 1],
      goal,
      level === "near" ? 0.01 : 0.08,
    ),
    path = `${to}/motorcycle-${level}.glb`;
  told.push(
    `${level} ${await write(path, P, N, { COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(tone), true] }, own)} of ${index.length / 3} tris, ${(statSync(path).size / 1e3).toFixed(0)} KB`,
  );
}
const round = (v: number) => +v.toFixed(2),
  [, tall, long] = range;
writeFileSync(
  `${to}/motorcycle-1.json`,
  JSON.stringify([
    {
      id: "motorcycle",
      paints: true,
      long: round(long[1] - long[0]),
      wide: 0.7,
      tall: round(tall[1]),
      front: round(long[1]),
      rear: round(long[0]),
      wheels: [],
    },
  ]),
);
console.log(told.join("; "), "lowest", round(tall[0]), "across", range[0].map(round), "along", long.map(round));
