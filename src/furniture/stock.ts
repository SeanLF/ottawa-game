import { backed } from "./print";
import { modelOf } from "../packed/binary";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Cover } from "./covers";
import type { Fences } from "./fences";
import { siteShapes, withSites } from "../sites/index.ts";
import { forms, withWorks } from "./works";
import boxes from "../green/small.json" with { type: "json" };
import { fountainShapes } from "../fountains/shape.ts";

export type Level = "near" | "far" | "speck";
export type Shape = Record<"near" | "far", THREE.BufferGeometry> & { speck?: THREE.BufferGeometry };
export interface Signals {
  poles: [x: number, y: number, size: number, high?: number][];
  beams: [pole: number, turn: number, long: number][];
  heads: [
    pole: number,
    out: number,
    turn: number,
    up: number,
    face: number,
    crossing: number,
    way: 0 | 1,
    walk: 0 | 1,
  ][];
  names?: [pole: number, out: number, turn: number, up: number, face: number, wide: number, name: string][];
  dark?: number[];
}
type Piece = [shape: string, out?: number, side?: number, up?: number, turn?: number, paint?: number];
export interface Kind {
  name: string;
  city: 0 | 1 | 2;
  see: number;
  near: number;
  looks: { share?: number; parts: Piece[] }[];
  tints?: (string | string[])[];
  wear?: [number, number];
  size?: [number, number];
  solid: [out: number, side: number, r: number][];
  low?: boolean;
  months?: [from: number, to: number];
  old?: boolean;
  rest?: number;
  glow?: [out: number, reach: number, power: number, colour: string];
}
export type Row = [
  kind: number,
  x: number,
  y: number,
  face: number,
  seed: number,
  high?: number | null,
  size?: number,
  ...words: string[],
];
export interface Stock {
  pack: string;
  signals: Signals;
  kinds?: Kind[];
  rows?: Record<string, Row[]>;
  covers?: Record<string, Cover[]>;
}
const HOME = "/models/kit/",
  NOW = "furniture-9.json",
  BEFORE = "furniture-8.json";
const listed = async (): Promise<Stock> => {
  for (const name of [NOW, BEFORE]) {
    const r = await fetch(HOME + name);
    if (r.ok) return r.json() as Promise<Stock>;
  }
  throw new Error("the list of furniture is missing");
};
export const lines = async (): Promise<Fences | null> => {
  const r = await fetch(`${HOME}fences-3.json`);
  return r.ok ? (r.json() as Promise<Fences>) : null;
};
const SIZES = { position: 3, normal: 3, uv: 2, color: 4 } as const;
const plain = (from: THREE.BufferGeometry, at: THREE.Matrix4): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(SIZES)) {
    const a = from.getAttribute(name),
      own = new Float32Array(a.count * size);
    for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) own[k * size + q] = a.getComponent(k, q);
    g.setAttribute(name === "color" ? "dye" : name, new THREE.BufferAttribute(own, size));
  }
  g.setIndex(from.index);
  return g.applyMatrix4(at);
};
const LEAF = 4;
const stripped = (g: THREE.BufferGeometry): void => {
  const dye = g.getAttribute("dye"),
    index = g.getIndex()!;
  g.setIndex(Array.from(index.array).filter((v) => Math.floor((dye.getW(v) * 255) / 16 + 0.02) !== LEAF));
};
export const stock = async (): Promise<{ data: Stock; shapes: Map<string, Shape> }> => {
  const data = await listed(),
    { scene } = await modelOf(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), HOME + data.pack),
    found = new Map<string, Partial<Shape>>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const m = o as THREE.Mesh,
      cut = o.name.lastIndexOf("-");
    if (!m.isMesh) return;
    const name = o.name.slice(0, cut);
    const shape = backed(plain(m.geometry, m.matrixWorld));
    if (name in boxes.boxes) stripped(shape);
    found.set(name, { ...found.get(name), [o.name.slice(cut + 1)]: shape });
  });
  return {
    data: withSites(withWorks(data)),
    shapes: new Map([...(found as Map<string, Shape>), ...forms(), ...siteShapes(), ...fountainShapes()]),
  };
};
