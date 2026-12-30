import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GetWoodPreset, WoodGenuses, WoodNodeMaterial } from "three/addons/materials/WoodNodeMaterial.js";
import * as THREE from "three/webgpu";
import { mix, normalGeometry } from "three/tsl";
import sizes from "./doors.json" with { type: "json" };

const L = sizes.leaf,
  GROOVE = mix(0.3, 1, normalGeometry.z.abs().pow(3)),
  UPRIGHT = new THREE.Matrix4().makeRotationX(Math.PI / 2);
export type Kind = keyof typeof L.kinds;
export interface Panel {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const panels = (wide: number, high: number): Panel[] => {
  const { stile, rail, foot, lock, top, most } = L,
    columns = wide > L.double ? 2 : 1,
    w = (wide - stile * (columns + 1)) / columns,
    above = high - rail - top,
    rows: [number, number][] = [[foot, lock]],
    n = Math.max(1, Math.ceil((above - lock - rail) / most)),
    tall = (above - lock - rail * n) / n;
  for (let k = 0; k < n; k += 1) rows.push([lock + rail + k * (tall + rail), lock + rail + k * (tall + rail) + tall]);
  rows.push([above + rail, high - rail]);
  return rows.flatMap(([from, to]) =>
    Array.from({ length: columns }, (_, c) => ({ x: stile + c * (w + stile), y: from, w, h: to - from })),
  );
};
const rect = <T extends THREE.Path>(path: T, { x, y, w, h }: Panel): T => {
  path.moveTo(x, y);
  path.lineTo(x + w, y);
  path.lineTo(x + w, y + h);
  path.lineTo(x, y + h);
  path.closePath();
  return path;
};
const slab = (shape: THREE.Shape, thick: number, bevel: number, rise: number): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(shape, {
    depth: thick - 2 * rise,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: rise,
    bevelSegments: 2,
    steps: 1,
  }).translate(0, 0, rise - thick / 2);
const joined = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const whole = mergeGeometries(list);
  for (const one of list) one.dispose();
  return whole;
};
export const leafOf = (wide: number, high: number): THREE.BufferGeometry => {
  const fields = panels(wide, high),
    frame = rect(new THREE.Shape(), { x: 0, y: 0, w: wide, h: high });
  frame.holes.push(...fields.map((p) => rect(new THREE.Path(), p)));
  return joined([
    slab(frame, L.thick, 0.008, 0.008),
    ...fields.flatMap((p) => {
      const gap = L.gap,
        inner = { x: p.x + gap, y: p.y + gap, w: p.w - 2 * gap, h: p.h - 2 * gap };
      return [
        slab(
          rect(new THREE.Shape(), { x: p.x - 0.02, y: p.y - 0.02, w: p.w + 0.04, h: p.h + 0.04 }),
          L.thick * 0.35,
          0.001,
          0.001,
        ),
        slab(rect(new THREE.Shape(), inner), L.thick * 0.86, L.slope, L.thick * 0.24),
      ];
    }),
  ]);
};
export const pullOf = (wide: number, high: number): THREE.BufferGeometry => {
  const { from, long, thick, out, edge } = L.pull,
    size = Math.min(long, high * 0.3),
    x = wide - edge,
    bar = L.thick / 2 + out;
  return joined(
    [-1, 1].flatMap((face) => [
      new THREE.CapsuleGeometry(thick, size, 6, 14).translate(x, from + size / 2, face * bar),
      ...[0.1, 0.9].flatMap((share) => [
        new THREE.CylinderGeometry(thick * 0.75, thick * 0.75, out, 12)
          .rotateX(Math.PI / 2)
          .translate(x, from + size * share, face * (bar - out / 2)),
        new THREE.CylinderGeometry(thick * 1.7, thick * 1.9, 0.012, 16)
          .rotateX((face * Math.PI) / 2)
          .translate(x, from + size * share, face * (L.thick / 2 + 0.006)),
      ]),
    ]),
  );
};
export const hinged = (geometry: THREE.BufferGeometry, side: number): THREE.BufferGeometry =>
  side > 0 ? geometry.rotateY(Math.PI) : geometry;
const made = new Map<Kind | "brass", THREE.Material>();
const make = (kind: Kind | "brass"): THREE.Material => {
  if (kind === "brass") return new THREE.MeshStandardNodeMaterial({ color: L.brass, metalness: 0.75, roughness: 0.28 });
  const row = L.kinds[kind];
  if (!("genus" in row))
    return new THREE.MeshStandardNodeMaterial({ color: row.colour, metalness: 0.6, roughness: 0.42 });
  const preset = GetWoodPreset(WoodGenuses.find((g) => g === row.genus) ?? "mahogany", "semigloss"),
    grain = new WoodNodeMaterial(preset),
    wood = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  Object.assign(wood, preset, {
    clearcoat: 0.5,
    darkGrainColor: new THREE.Color(row.dark),
    lightGrainColor: new THREE.Color(row.light),
    transformationMatrix: new THREE.Matrix4().makeTranslation(0.35, 0.2, 0.6).multiply(UPRIGHT),
    colorNode: (grain.colorNode as THREE.Node<"vec3">).mul(GROOVE),
  });
  grain.dispose();
  return wood;
};
export const finish = (kind: Kind | "brass"): THREE.Material => {
  const had = made.get(kind) ?? make(kind);
  made.set(kind, had);
  return had;
};
