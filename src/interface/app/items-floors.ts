import * as THREE from "three";
import patterns from "../../base/contracts/paving-patterns.json" with { type: "json" };
import roles from "../../place/buildings/interiors/surfaces.json" with { type: "json" };
import { dressed } from "../../place/buildings/interiors/surfaces.ts";
import { material as paved } from "../../place/ground/paving/index.ts";
import data from "./items.json" with { type: "json" };
import type { Floor, ItemRow } from "./items-layout.ts";
import { materialFor } from "./items-surfaces.ts";
import { insideLook } from "./items-surfaces-colours.ts";

const { field, floors: named, spacing } = data,
  LIFT = 0.02;
type Role = keyof ReturnType<typeof dressed> & keyof typeof roles;
const isPattern = (name: string): name is keyof typeof patterns => name in patterns,
  isRole = (name: string): name is Role => name in roles;

const materialOf = (name: string, inside: ReturnType<typeof dressed>): { material: THREE.Material; size: number } => {
  if (isPattern(name)) return { material: paved(name), size: patterns[name].wide };
  if (isRole(name)) return { material: inside[name], size: roles[name].size };
  return { material: materialFor(name), size: 1 };
};
const slab = ({ x, y, wide, deep }: Floor, size: number): THREE.BufferGeometry => {
  const flat = new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(x - field.x, 0, field.y - y),
    at = flat.getAttribute("position"),
    uv = flat.getAttribute("uv"),
    colour = new THREE.BufferAttribute(new Float32Array(at.count * 4).fill(1), 4);
  for (let k = 0; k < at.count; k += 1) {
    uv.setXY(k, at.getX(k) / size, at.getZ(k) / size);
  }
  flat.setAttribute("color", colour);
  return flat;
};

export const floors = (scene: THREE.Scene, rows: readonly ItemRow[]): void => {
  const inside = dressed(undefined, insideLook()),
    court = { x: field.x, y: field.y, wide: spacing.start * 2, deep: spacing.start * 2 },
    all: [string, Floor][] = [
      [named.court, court],
      ...rows.flatMap(({ name, floor }): [string, Floor][] =>
        floor ? [[(named as Record<string, string>)[name], floor]] : [],
      ),
    ];
  for (const [name, floor] of all) {
    if (name === "grass") continue;
    const { material, size } = materialOf(name, inside),
      mesh = new THREE.Mesh(slab(floor, size), material);
    mesh.name = `Item gallery floor ${name}`;
    mesh.position.set(field.x, field.height + LIFT, -field.y);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
};
