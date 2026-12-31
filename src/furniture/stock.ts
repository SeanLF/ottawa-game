import { backed, codeOf } from "./print.ts";
import { FLOOD, GLOW } from "./forms.ts";
import { modelOf } from "../packed/binary.ts";
import { finished } from "./finish.ts";
import { emittersOf } from "./glows.ts";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Cover } from "./covers";
import type { Fences } from "./fences";
import { siteShapes, withSites } from "../sites/index.ts";
import { forms, withWorks } from "./works.ts";
import { shelved } from "../core/shelf.ts";
import boxes from "../green/small.json" with { type: "json" };
import { fountainShapes } from "../fountains/shape.ts";
import type { Kind, Light } from "../design/item-kind.ts";
import kinds from "../../builder/kinds.json" with { type: "json" };
import { leaves, resolve } from "../design/things.ts";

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
  authoredLights = new Map(kinds.flatMap(({ name, light }) => (light ? [[name, light as Light] as const] : [])));
export const updateLights = (data: Stock): Stock => {
  for (const kind of data.kinds ?? []) {
    const light = authoredLights.get(kind.name);
    if (light && (!kind.light || "strength" in kind.light)) kind.light = light;
  }
  return data;
};
export const stockLists = ["furniture-11.json", "furniture-10.json", "furniture-9.json", "furniture-8.json"];
const listed = async (): Promise<Stock> => {
  for (const name of stockLists) {
    const r = await fetch(HOME + name);
    if (r.ok) return updateLights(await r.json());
  }
  throw new Error("the list of furniture is missing");
};
export const lines = async (): Promise<Fences | null> => {
  const r = await fetch(`${HOME}fences-3.json`);
  if (!r.ok) return null;
  const fences = (await r.json()) as Fences;
  return { ...fences, rows: shelved(fences.rows) };
};
const SIZES = { position: 3, normal: 3, uv: 2, color: 4 } as const;
const tintEmitter = (shape: THREE.BufferGeometry, name: string): void => {
  const light = authoredLights.get(name);
  if (!light || !("colour" in light)) return;
  const dye = shape.getAttribute("dye"),
    { r, g, b } = new THREE.Color(light.colour).getRGB(new THREE.Color(), THREE.SRGBColorSpace);
  for (let k = 0; k < dye.count; k += 1) if ([GLOW, FLOOD].includes(codeOf(dye.getW(k)))) dye.setXYZ(k, r, g, b);
};
const plain = (from: THREE.BufferGeometry, at: THREE.Matrix4): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(SIZES)) {
    const a = from.getAttribute(name),
      own = new Float32Array(a.count * size);
    for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) own[k * size + q] = a.getComponent(k, q);
    g.setAttribute(
      name === "color" ? "dye" : name,
      new THREE.BufferAttribute(name === "color" ? finished(own) : own, size),
    );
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
const leafShape = new Map(leaves.map((one) => [one.id, one.shape]));
const flagParts = (): Kind["looks"][number]["parts"] =>
  resolve("street:flagpole", { variant: "canada" }).map(
    ({ leaf, matrix }): [string, number, number, number, number] => [
      leafShape.get(leaf) ?? leaf,
      matrix[12],
      matrix[14],
      matrix[13],
      0,
    ],
  );
const composeFlags = (data: Stock): Stock => {
  for (const kind of data.kinds ?? []) if (kind.name === "flag") kind.looks = [{ parts: flagParts() }];
  return data;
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
    tintEmitter(shape, name);
    if (name in boxes.boxes) stripped(shape);
    found.set(name, { ...found.get(name), [o.name.slice(cut + 1)]: shape });
  });
  const shapes = new Map([...(found as Map<string, Shape>), ...forms(), ...siteShapes(), ...fountainShapes()]);
  shapes.delete("flag");
  const composed = composeFlags(withSites(withWorks(data)));
  for (const kind of composed.kinds ?? []) {
    if (!kind.light || !("lumens" in kind.light)) continue;
    const heads = kind.looks.flatMap(({ parts }) =>
      parts.flatMap(([name, out = 0, side = 0, up = 0]) =>
        emittersOf((shapes.get(name)?.near as THREE.BufferGeometry | undefined) ?? new THREE.BufferGeometry()).map(
          ([x, y, z]) => ({ at: [out + z, side + x, up + y] as [number, number, number] }),
        ),
      ),
    );
    if (heads.length > 1) kind.light = { ...kind.light, heads };
  }
  const { rows = {}, covers = {} } = composed;
  return { data: { ...composed, rows: shelved(rows), covers: shelved(covers) }, shapes };
};
