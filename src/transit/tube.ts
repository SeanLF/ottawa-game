import * as THREE from "three";
import { type Path, rail, spot, TUNNEL } from "./timetable.ts";

/** The tunnel as he sees it from a train: walls close by and a lamp every few metres. Nothing else is down there yet. */
const RING = 3,
  LAMP = 4,
  WALL: readonly [off: number, up: number][] = [
    [-2.2, -0.2],
    [-2.2, 1.1],
    [-2.2, 3.2],
    [-1.5, 4.2],
    [1.5, 4.2],
    [2.2, 3.2],
    [2.2, 1.1],
    [2.2, -0.2],
    [-2.2, -0.2],
  ],
  GLOW = [1, 0.5, 0.26, 0.5],
  STONE = [0.2, 0.185, 0.16],
  SHINE = [1.5, 1.3, 0.95];
export const stretches = ({ far, kind }: Path): [from: number, to: number][] => {
  const out: [number, number][] = [];
  for (let k = 1, start = -1; k < kind.length; k += 1) {
    if (kind[k] === TUNNEL && start < 0) start = k;
    if (start >= 0 && (kind[k] !== TUNNEL || k === kind.length - 1)) {
      if (far[k] - far[start] > RING) out.push([far[start], far[k]]);
      start = -1;
    }
  }
  return out;
};
export const tubeOf = (path: Path): { at: number[]; colour: number[]; index: number[] } => {
  const at: number[] = [],
    colour: number[] = [],
    index: number[] = [],
    put = (s: number, off: number, up: number, paint: number[], much: number): number => {
      const p = spot(path, s);
      at.push(p.x + p.dy * off, rail(path, s) + up, -(p.y - p.dx * off));
      colour.push(...paint.map((c) => c * much));
      return at.length / 3 - 1;
    };
  const quad = (a: number, b: number, c: number, d: number): void => {
    index.push(a, b, c, a, c, d);
  };
  for (const [from, to] of stretches(path)) {
    let last = -1;
    const n = Math.ceil((to - from) / RING);
    for (let k = 0; k <= n; k += 1) {
      const s = from + ((to - from) * k) / n,
        first = at.length / 3;
      for (const [off, up] of WALL) put(s, off, up, STONE, GLOW[k % LAMP] * (up < 0 ? 0.35 : up > 4 ? 0.7 : 1));
      if (last >= 0)
        for (let q = 0; q < WALL.length - 1; q += 1) quad(last + q, first + q, first + q + 1, last + q + 1);
      last = first;
      if (k % LAMP === 0 && k && k < n)
        for (const side of [-1, 1])
          quad(
            put(s - 0.6, side * 2.15, 2.75, SHINE, 1),
            put(s + 0.6, side * 2.15, 2.75, SHINE, 1),
            put(s + 0.6, side * 2.15, 2.9, SHINE, 1),
            put(s - 0.6, side * 2.15, 2.9, SHINE, 1),
          );
    }
  }
  return { at, colour, index };
};
export const tubes = (scene: THREE.Scene) => {
  const made = new Map<Path, THREE.Mesh>(),
    paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  let shown: THREE.Mesh | null = null;
  const make = (path: Path): THREE.Mesh => {
    const { at, colour, index } = tubeOf(path),
      g = new THREE.BufferGeometry()
        .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
        .setAttribute("color", new THREE.Float32BufferAttribute(colour, 3))
        .setIndex(index),
      m = new THREE.Mesh(g, paint);
    scene.add(m);
    made.set(path, m);
    return m;
  };
  /** The tunnels of the track his train is on, or none. */
  return {
    show: (path: Path | null): void => {
      const next = path ? (made.get(path) ?? make(path)) : null;
      if (next === shown) return;
      if (shown) shown.visible = false;
      if (next) next.visible = true;
      shown = next;
    },
  };
};
