import { GetWoodPreset, WoodGenuses, WoodNodeMaterial } from "three/addons/materials/WoodNodeMaterial.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mix, normalGeometry } from "three/tsl";
import * as THREE from "three/webgpu";
import sizes from "./doors.json" with { type: "json" };
import type { Point } from "./plan.ts";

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
const EPS = 1e-4;
type Ring = readonly Point[];
interface Cut {
  outline: Ring;
  open: number;
}
const areaOf = (ring: Ring): number =>
  Math.abs(
    ring.reduce((sum, [x, y], k) => {
      const [a, b] = ring[(k + 1) % ring.length];
      return sum + x * b - a * y;
    }, 0),
  ) / 2;
const topAt = (outline: Ring, x: number): number => {
  let top = -Infinity;
  for (let k = 0; k < outline.length; k += 1) {
    const [ax, ay] = outline[k],
      [bx, by] = outline[(k + 1) % outline.length];
    if (Math.abs(bx - ax) < 1e-12) {
      if (Math.abs(x - ax) < 1e-9) top = Math.max(top, ay, by);
      continue;
    }
    if (x < Math.min(ax, bx) - 1e-9 || x > Math.max(ax, bx) + 1e-9) continue;
    const t = Math.max(0, Math.min(1, (x - ax) / (bx - ax)));
    top = Math.max(top, ay + (by - ay) * t);
  }
  return top;
};
const leafRing = (outline: Ring, wide: number, open: number): Point[] => {
  const a = -open,
    b = -open + wide,
    xs = [...new Set([a, b, ...outline.map(([x]) => x).filter((x) => x > a + 1e-9 && x < b - 1e-9)])].sort(
      (p, q) => p - q,
    ),
    top = xs.map((x): Point => [x + open, topAt(outline, x)]);
  return [[0, 0], [wide, 0], ...top.reverse()];
};
const clipField = (
  { outline, open }: Cut,
  { x0, x1, y0, cap, off }: { x0: number; x1: number; y0: number; cap: number; off: number },
): Point[] | null => {
  const limit = (u: number): number => Math.min(cap, topAt(outline, -open + u) - L.rail + off);
  if (x1 - x0 < 1e-4 || limit(x1) < y0 + EPS) return null;
  let from = x0;
  if (limit(x0) <= y0 + EPS) {
    let [lo, hi] = [x0, x1];
    for (let k = 0; k < 40; k += 1) {
      const mid = (lo + hi) / 2;
      if (limit(mid) > y0 + EPS) hi = mid;
      else lo = mid;
    }
    from = hi;
  }
  const xs = [x0, x1, from, ...outline.map(([x]) => x + open)]
    .filter((u) => u >= from - 1e-9 && u <= x1 + 1e-9)
    .filter((u, k, all) => all.findIndex((v) => Math.abs(v - u) < 1e-9) === k)
    .sort((p, q) => p - q);
  if (xs.length < 2) return null;
  const top = xs.map((u): Point => [u, limit(u)]),
    ring: Point[] = [[from, y0], [x1, y0], ...top.reverse()];
  return areaOf(ring) > 1e-6 ? ring : null;
};
const shapeOf = (ring: Ring): THREE.Shape => new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)));
const pathOf = (ring: Ring): THREE.Path => new THREE.Path(ring.map(([x, y]) => new THREE.Vector2(x, y)));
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
export const leafOf = (outline: Ring, wide: number): THREE.BufferGeometry => {
  const open = Math.max(...outline.map(([x]) => Math.abs(x))),
    high = Math.max(...outline.map(([, y]) => y)),
    cut: Cut = { outline, open },
    fields = panels(wide, high).flatMap((p) => {
      const hole = clipField(cut, { x0: p.x, x1: p.x + p.w, y0: p.y, cap: p.y + p.h, off: 0 });
      if (!hole) return [];
      const gap = L.gap,
        back = clipField(cut, {
          x0: p.x - 0.02,
          x1: p.x + p.w + 0.02,
          y0: p.y - 0.02,
          cap: p.y + p.h + 0.02,
          off: 0.02,
        }),
        inner = clipField(cut, {
          x0: p.x + gap,
          x1: p.x + p.w - gap,
          y0: p.y + gap,
          cap: p.y + p.h - gap,
          off: -gap,
        });
      return [{ hole, back, inner }];
    }),
    frame = shapeOf(leafRing(outline, wide, open));
  frame.holes.push(...fields.map(({ hole }) => pathOf(hole)));
  return joined([
    slab(frame, L.thick, 0.008, 0.008),
    ...fields.flatMap(({ back, inner }) => [
      ...(back ? [slab(shapeOf(back), L.thick * 0.35, 0.001, 0.001)] : []),
      ...(inner ? [slab(shapeOf(inner), L.thick * 0.86, L.slope, L.thick * 0.24)] : []),
    ]),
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
