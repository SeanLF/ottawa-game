import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lensOf, lensSettings as table } from "../../base/contracts/vehicles.ts";
import { BRAKE, LAMP } from "./lamp-roles.ts";
import baked from "./lens-depths.json" with { type: "json" };

export const ENDS = ["head", "tail"] as const;
type End = (typeof ENDS)[number];
type Pane = NonNullable<NonNullable<ReturnType<typeof lensOf>>[End]>;
export type Depths = Partial<Record<End, number[][]>>;

export const discOf = ([x, y, , width, height]: Pane, end: End, side: number): THREE.BufferGeometry => {
  const shape = new THREE.CircleGeometry(0.5, 14).scale(width, height, 1),
    at = shape.getAttribute("position");
  if (end === "tail") shape.rotateY(Math.PI);
  for (let i = 0; i < at.count; i += 1) at.setXY(i, side * x + at.getX(i), y + at.getY(i));
  return shape;
};

const worn = (body: THREE.BufferGeometry, pane: Pane, end: End, side: number, depths: number[]) => {
  const shape = discOf(pane, end, side),
    at = shape.getAttribute("position"),
    n = at.count;
  for (let i = 0; i < n; i += 1) at.setZ(i, depths[i]);
  shape.deleteAttribute("uv");
  shape.computeVertexNormals();
  shape
    .setAttribute(
      "color",
      new THREE.Float32BufferAttribute(
        Array.from({ length: n * 4 }, (_, i) => table[end][i % 4]),
        4,
      ),
    )
    .setAttribute("gear", new THREE.BufferAttribute(new Float32Array(n * 4), 4))
    .setAttribute("joint", new THREE.BufferAttribute(new Float32Array(n), 1));
  if (body.hasAttribute("wheelRadius"))
    shape.setAttribute("wheelRadius", new THREE.BufferAttribute(new Float32Array(n), 1));
  return shape;
};

const dimmed = (g: THREE.BufferGeometry, end: End): void => {
  const color = g.getAttribute("color"),
    at = g.getAttribute("position");
  for (let i = 0; i < color.count; i += 1) {
    const kind = color.getW(i),
      lamp = end === "head" ? Math.abs(kind - LAMP) < 0.02 : kind >= BRAKE && at.getZ(i) < 0;
    if (lamp) color.setW(i, 0);
  }
};

export const lensed = (g: THREE.BufferGeometry, id: string, depths: Depths | undefined): THREE.BufferGeometry => {
  const row = lensOf(id);
  if (!row || !depths) return g;
  const added: THREE.BufferGeometry[] = [];
  for (const end of ENDS) {
    const pane = row[end],
      sides = depths[end];
    if (!pane || !sides) continue;
    added.push(worn(g, pane, end, -1, sides[0]), worn(g, pane, end, 1, sides[1]));
    dimmed(g, end);
  }
  if (!added.length) return g;
  const joined = mergeGeometries([g, ...added]);
  for (const shape of added) shape.dispose();
  return joined;
};

export const depthsOf = (id: string, body: string): Depths | undefined =>
  (baked.bodies as Record<string, Depths>)[`${id} ${body}`];
