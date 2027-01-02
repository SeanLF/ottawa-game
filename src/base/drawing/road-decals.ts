import * as THREE from "three";
import type { Mark } from "../../place/ground/roads/road-markings.ts";
import { CELL } from "../core/runtime-globals.ts";
import { oneCopy } from "./free-after-upload.ts";
import { named } from "./shader-nodes/material-names.ts";

const SOFT = 0.08,
  KINDS = 16;
const material = named(
  "mark",
  new THREE.MeshStandardMaterial({
    roughness: 0.75,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  }),
);
export const paint = (
  list: Mark[],
  x0: number,
  y0: number,
  height: (x: number, y: number) => number,
  mask?: { data: Uint8Array; width: number; height: number },
): THREE.Mesh | null => {
  const at: number[] = [],
    mark: number[] = [],
    way: number[] = [],
    index: number[] = [],
    read = (px: number, py: number): number => {
      if (!mask) return 1;
      const u = Math.max(0, Math.min(mask.width - 1, ((px - x0) / CELL) * mask.width - 0.5)),
        v = Math.max(0, Math.min(mask.height - 1, ((py - y0) / CELL) * mask.height - 0.5)),
        a = Math.floor(u),
        b = Math.floor(v),
        s = u - a,
        t = v - b,
        cell = (p: number, q: number) =>
          mask.data[(Math.min(mask.height - 1, q) * mask.width + Math.min(mask.width - 1, p)) * 4] / 255;
      return (
        (cell(a, b) * (1 - s) + cell(a + 1, b) * s) * (1 - t) + (cell(a, b + 1) * (1 - s) + cell(a + 1, b + 1) * s) * t
      );
    };
  for (const { kind, wide, from, say, at: line } of list) {
    const half = wide / 2 + SOFT,
      base = at.length / 3;
    let s = from;
    line.forEach(([x, y], k) => {
      const [ax, ay] = line[Math.max(0, k - 1)],
        [bx, by] = line[Math.min(line.length - 1, k + 1)],
        l = Math.hypot(bx - ax, by - ay) || 1,
        nx = -(by - ay) / l,
        ny = (bx - ax) / l;
      if (k) s += Math.hypot(x - line[k - 1][0], y - line[k - 1][1]);
      for (const side of [half, -half]) {
        const px = x0 + x + nx * side,
          py = y0 + y + ny * side;
        at.push(px, height(px, py) + 0.045, -py);
        mark.push(side, wide / 2, s, kind + say * KINDS);
        way.push(read(px, py));
      }
      if (k) {
        const o = base + k * 2;
        index.push(o - 2, o - 1, o, o - 1, o + 1, o);
      }
    });
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("mark", new THREE.Float32BufferAttribute(mark, 4));
  g.setAttribute("way", new THREE.Float32BufferAttribute(way, 1));
  g.setIndex(index);
  const m = new THREE.Mesh(oneCopy(g), material);
  m.receiveShadow = true;
  m.renderOrder = 3;
  return m;
};
