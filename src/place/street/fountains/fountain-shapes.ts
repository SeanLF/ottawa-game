import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Shape } from "../furniture/shape-catalogue.ts";
import told from "./fountain.json" with { type: "json" };

type Profile = readonly (readonly [radius: number, up: number])[];
const BASIN: Profile = [
    [2, 0],
    [2.02, 0.08],
    [1.92, 0.14],
    [1.9, 0.38],
    [1.98, 0.42],
    [2.02, 0.46],
    [2.02, 0.51],
    [1.98, 0.545],
    [1.75, 0.545],
    [1.71, 0.51],
    [1.7, 0.45],
    [1.7, 0.1],
    [0.001, 0.1],
  ],
  BOWL: Profile = [
    [0.34, 0.1],
    [0.3, 0.16],
    [0.26, 0.3],
    [0.17, 0.5],
    [0.15, 0.95],
    [0.3, 1.06],
    [0.72, 1.18],
    [0.76, 1.21],
    [0.76, 1.24],
    [0.73, 1.265],
    [0.69, 1.265],
    [0.66, 1.23],
    [0.3, 1.15],
    [0.001, 1.13],
  ];

export const lobe = (angle: number): number => {
  const { deep, round } = told.lobe;
  return 1 - deep + deep * Math.abs(Math.cos(2 * angle)) ** round;
};

export const arc = (t: number): [out: number, up: number] => {
  const [out, up] = told.jets.from;
  return [out + (told.jets.to - out) * t, up - (up - told.low.water) * t * t];
};

const turned = (profile: Profile, round: number, lobed: boolean): THREE.BufferGeometry => {
  const g = new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      round,
    ),
    at = g.getAttribute("position");
  for (let k = 0; lobed && k < at.count; k += 1) {
    const x = at.getX(k),
      z = at.getZ(k),
      much = lobe(Math.atan2(z, x));
    at.setXYZ(k, x * much, at.getY(k), z * much);
  }
  return toCreasedNormals(g, Math.PI / 5);
};

const joined = (parts: THREE.BufferGeometry[], groups = false): THREE.BufferGeometry => {
  const made = mergeGeometries(parts, groups);
  if (!made) throw new Error("fountain parts do not match");
  return made;
};

const bowl = (round: number): THREE.BufferGeometry =>
  joined([turned(BASIN, round, true), turned(BOWL, round / 2, false)]);

const disc = ({ water, wide }: { water: number; wide: number }, round: number, lobed: boolean) =>
  turned(
    [1, 0.75, 0.5, 0.25, 0.001].map((share) => [wide * share, water] as const),
    round,
    lobed,
  );

type Corner = [x: number, y: number, z: number, u: number, v: number];
const sheet = (rows: [Corner, Corner][]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry(),
    all = rows.slice(1).flatMap((next, k) => {
      const [a, b] = rows[k],
        [c, d] = next;
      return [a, b, c, b, d, c];
    });
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      all.flatMap(([x, y, z]) => [x, y, z]),
      3,
    ),
  );
  g.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      all.flatMap(([, , , u, v]) => [u, v]),
      2,
    ),
  );
  g.computeVertexNormals();
  return g;
};

const ribbon = (
  path: (t: number) => [out: number, up: number],
  angle: number,
  [thin, broad]: number[],
  seed: number,
  steps: number,
): THREE.BufferGeometry[] => {
  const x = Math.cos(angle),
    z = Math.sin(angle);
  return [true, false].map((flat) =>
    sheet(
      Array.from({ length: steps + 1 }, (_, k) => {
        const t = k / steps,
          [out, up] = path(t),
          half = (thin + (broad - thin) * t) / 2,
          side = (way: number): Corner => [
            x * out - (flat ? z * half * way : 0),
            up + (flat ? 0 : half * way),
            z * out + (flat ? x * half * way : 0),
            seed + (way + 1) * 0.499,
            t,
          ];
        return [side(-1), side(1)];
      }),
    ),
  );
};

const puff = (angle: number, seed: number): THREE.BufferGeometry[] => {
  const { to, mist } = told.jets,
    { water } = told.low,
    x = Math.cos(angle) * to,
    z = Math.sin(angle) * to;
  return [0, Math.PI / 2].map((turn) => {
    const ax = Math.cos(angle + turn) * mist,
      az = Math.sin(angle + turn) * mist,
      row = (up: number, v: number): [Corner, Corner] => [
        [x - ax, water + up, z - az, seed, v],
        [x + ax, water + up, z + az, seed + 0.998, v],
      ];
    return sheet([row(-0.02, 2), row(mist * 1.6, 3)]);
  });
};

const falls = (steps: number, mists: boolean): THREE.BufferGeometry => {
  const { count, wide } = told.jets,
    { from, to, wide: broad } = told.rise,
    jets = Array.from({ length: count }, (_, k) => {
      const angle = (k * Math.PI * 2) / count;
      return [...ribbon(arc, angle, wide, k, steps), ...(mists ? puff(angle, k) : [])];
    }),
    middle = [0, Math.PI / 4].flatMap((turn) =>
      ribbon((t) => [0.001, from + (to - from) * t], turn, [broad / 2, broad], count, 4),
    );
  return joined([...jets.flat(), ...middle]);
};

const water = (round: number): THREE.BufferGeometry =>
  joined([disc(told.low, round, true), disc(told.high, round / 2, false)]);

export const fountainShapes = (): Map<string, Shape> =>
  new Map([
    ["fountain_bowl", { near: bowl(128), far: bowl(48) }],
    [
      "fountain_water",
      {
        near: joined([water(96), falls(12, true)], true),
        far: joined([water(40), falls(5, false)], true),
      },
    ],
  ]);
