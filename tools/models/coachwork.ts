import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { writer } from "./glb.ts";
import { holes, smears } from "../../src/people/hull.ts";
import { shellOf, type Shell } from "../../src/people/source.ts";
const [rides] = process.argv.slice(2),
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }),
  write = writer(io, true);
export const KIND = {
    plain: 0,
    sign: 32,
    glass: 64,
    inside: 80,
    turn: 96,
    paint: 128,
    chrome: 150,
    lamp: 191,
    brake: 255,
  },
  PART = { still: 0, wheel: 1, steer: 2, leaf: 3, sign: 4, fold: 5 };
export const heap = () => {
  const at: number[] = [],
    up: number[] = [],
    tone: number[] = [],
    part: number[] = [],
    index: number[] = [],
    rgb = new Color();
  const point = (p: number[], n: number[], colour: ColorRepresentation, kind: number, own = [0, 0, 0, 0]) => {
    rgb.set(colour);
    at.push(...p);
    up.push(...n);
    tone.push(Math.round(rgb.r * 255), Math.round(rgb.g * 255), Math.round(rgb.b * 255), kind);
    part.push(...own);
    return at.length / 3 - 1;
  };
  const ownAt = (own: number[] | number[][] | undefined, k: number): number[] | undefined => {
    if (!own) return undefined;
    if (typeof own[0] === "number") return own as number[];
    return (own as number[][])[k];
  };
  const quad = (
    p: number[][],
    n: number[] | number[][],
    colour: ColorRepresentation,
    kind: number,
    own?: number[] | number[][],
  ) => {
    const o = p.map((q, k) =>
      point(q, Array.isArray(n[0]) ? (n as number[][])[k] : (n as number[]), colour, kind, ownAt(own, k)),
    );
    index.push(o[0], o[1], o[2], o[0], o[2], o[3]);
  };
  const add = (g: BufferGeometry, colour: ColorRepresentation, kind: number, m = new Matrix4(), own?: number[]) => {
    const c = g.clone().applyMatrix4(m),
      P = c.attributes.position,
      N = c.attributes.normal,
      base = at.length / 3;
    for (let k = 0; k < P.count; k += 1)
      point([P.getX(k), P.getY(k), P.getZ(k)], [N.getX(k), N.getY(k), N.getZ(k)], colour, kind, own);
    for (let k = 0; k < (c.index?.count ?? P.count); k += 1) index.push(base + (c.index ? c.index.getX(k) : k));
  };
  return { at, up, tone, part, index, quad, add };
};
export type Heap = ReturnType<typeof heap>;
export type Side = { x: number; y: number; n: number[] };
export type Paint = { nose: string; door: string; low: string[]; high: string; roof: string; cut: number };
export type VehicleSpec = {
  name: string;
  BODY: number;
  REST: number;
  front: number[][];
  middle: number[][];
  green?: boolean;
  paint: Paint;
};
export type ShellSpec = { front: number; back: number; doors: number[][]; panes: number[][]; red: number };
export type Section = {
  front: number;
  rear: number;
  axles: number[];
  room: number[];
  build: (h: Heap, fine: boolean) => number[][];
};
export const put = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, size = [1, 1, 1]) =>
    new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
      new Vector3(size[0], size[1], size[2]),
    ),
  box = (x: number, y: number, z: number) => new BoxGeometry(x, y, z);
const LIMIT = { holes: 0.001, shape: 0.025, ink: 0.025 },
  worst = (views: Record<string, number>, but?: string) =>
    Math.max(
      ...Object.entries(views)
        .filter(([view]) => view !== but)
        .map(([, v]) => v),
    );
const shells = new Map<string, Shell>();
let sound = true;
export const cast = async (id: string, level: string, h: Shell, joint?: string) => {
  const file = `${rides}/${id}-${level}.glb`,
    fine = level === "near",
    count = await write(
      file,
      new Float32Array(h.at),
      new Float32Array(h.up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
        _PART: ["VEC4", 4, Float32Array, new Float32Array(h.part), false],
      },
      new Uint32Array(h.index),
    ),
    own = await shellOf(file);
  if (fine) shells.set(id, own);
  const near = shells.get(id);
  if (!near) throw new Error(`${id} has no near shell`);
  const see = holes(own, own, 0.04),
    bad = worst(see, joint),
    shape = fine ? 0 : worst(holes(near, own, 0.12), joint),
    ink = fine ? 0 : worst(smears(near, own, 0.35), joint);
  if (bad > LIMIT.holes || shape > LIMIT.shape || ink > LIMIT.ink) sound = false;
  console.log(
    id,
    level,
    count,
    `holes ${(bad * 100).toFixed(2)}%`,
    `wrong shape ${(shape * 100).toFixed(2)}%`,
    `wrong colour ${(ink * 100).toFixed(2)}%`,
    bad > LIMIT.holes ? JSON.stringify(see) : "",
  );
  return count;
};
export const list = (rows: { id: string }[]) => {
  if (!sound) process.exit(1);
  const file = `${rides}/transit.json`,
    mine = new Set(rows.map((r) => r.id)),
    had: { id: string }[] = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as { id: string }[]).filter((r) => !mine.has(r.id))
      : [];
  writeFileSync(file, JSON.stringify([...had, ...rows]));
};
