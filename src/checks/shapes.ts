import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Mesh as Three } from "three";
import settings from "../base/core/hull-slicing.json" with { type: "json" };
import { type Hull, hullsOf, type Mesh, type Placing } from "../base/core/hull-slicing.ts";
import { shellOf } from "../life/people/gltf-source.ts";
import { monthsOf, type Stage, staged } from "../place/buildings/interiors/blueprint.ts";
import {
  fit,
  footOf,
  isPlinth,
  kitOf,
  type Laid,
  laidOf,
  onWall,
  turnsItself,
} from "../place/buildings/interiors/fittings.ts";
import { shapeOf } from "../place/buildings/interiors/furniture-collision.ts";
import { HALLS } from "../place/buildings/interiors/halls.ts";
import places from "../place/buildings/interiors/places.json" with { type: "json" };
import { MADE, made } from "../place/buildings/interiors/procedural-pieces.ts";
import { MODELS } from "../place/buildings/interiors/stalls.ts";

type Drawn = [Mesh, Placing][];
interface Listed {
  id: string;
  file: string;
}
export interface Shape {
  id: string;
  drawn: Drawn;
  hulls: readonly Hull[];
}
const PAGE = new URL("../../builder/page/", import.meta.url),
  STAYS_ROUND = "tree_bed",
  PLINTH = 4,
  { head: HEAD } = settings,
  AS_MADE: Placing = { out: 0, side: 0, up: 0, turn: 0, size: 1 };
const stages: Stage[] = HALLS.flatMap((h) =>
  h.cities.flatMap((style) => monthsOf(h).map((month) => staged(h, style, month))),
);
const drawnAs = (t: Laid): Drawn => {
  const kit = kitOf();
  fit(kit, { ...t, at: [0, 0], turn: 0 }, footOf(t));
  return Object.values(kit).flatMap(
    ({ at, index }): Drawn => (index.length ? [[{ at: Float32Array.from(at), index }, AS_MADE]] : []),
  );
};
export const fittingShapes = (): Shape[] =>
  [...new Map(stages.flatMap(laidOf).map((t) => [shapeOf(t), t]))]
    .filter(([, t]) => !turnsItself(t) && !onWall(t) && footOf(t) < HEAD)
    .map(([id, t]) => {
      const drawn = drawnAs(t);
      return { id, drawn, hulls: hullsOf(drawn, isPlinth(t) ? PLINTH : undefined) };
    });

const built = (id: string): Drawn => {
  const all: Drawn = [],
    root = made(id);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o as Three).isMesh) return;
    const { geometry, matrixWorld } = o as Three,
      shape = geometry.clone().applyMatrix4(matrixWorld);
    all.push([{ at: shape.getAttribute("position").array, index: shape.index?.array }, AS_MADE]);
  });
  return all;
};
const drawnIn = async (file: string): Promise<Drawn> => {
  if (file.startsWith(MADE)) return built(file.slice(MADE.length));
  const { at, index } = await shellOf(
    fileURLToPath(new URL(file.startsWith("/") ? file.slice(1) : `models/shop/${file}`, PAGE)),
  );
  return [[{ at, index }, AS_MADE]];
};
const shapesOf = (all: readonly Listed[]): Promise<Shape[]> =>
  Promise.all(
    all.map(async ({ id, file }) => {
      const drawn = await drawnIn(file);
      return { id, drawn, hulls: hullsOf(drawn) };
    }),
  );
const fileOf = (name: string): URL => new URL(`models/${name}.json`, PAGE),
  listed = (name: string): Listed[] => JSON.parse(readFileSync(fileOf(name), "utf8")) as Listed[];
export const pieceShapes = async (): Promise<Record<"goods" | "pots", Shape[]> | null> => {
  const names = ["shop/index", "shop/winter", "shop/court", "goods/goods"];
  if (!names.every((name) => existsSync(fileOf(name)))) return null;
  const [index, winter, court, wares] = names.map(listed),
    pot = winter.find(({ id }) => id === "tree")?.file ?? "",
    potted = new Set(stages.flatMap(({ plants }) => plants.map(({ piece }) => piece)));
  return {
    goods: await shapesOf(
      [...index, ...winter, ...court, ...wares, ...(places.kit as Listed[])]
        .filter(({ id }) => id !== STAYS_ROUND)
        .map(({ id, file }) => ({ id, file: id === "planter" ? pot : file })),
    ),
    pots: await shapesOf([...MODELS, ...index, ...winter].filter(({ id }) => potted.has(id))),
  };
};
const GRAIN = 100;
export const rowsOf = (hulls: readonly Hull[]): number[][] =>
  hulls.map(({ bottom, top, ring }) => [bottom, top, ...ring.flat()].map((v) => Math.round(v * GRAIN) / GRAIN));
