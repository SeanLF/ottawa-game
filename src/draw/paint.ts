import * as THREE from "three";
import { named } from "../draw/blocks/named.ts";
import type { Mark } from "../road/marks";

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
): THREE.Mesh | null => {
  const at: number[] = [],
    mark: number[] = [],
    index: number[] = [];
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
  g.setIndex(index);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  m.renderOrder = 3;
  return m;
};
