import * as THREE from "three";
import { type Path, rail, spot, TUNNEL } from "./timetable.ts";
import { covered } from "./tunnel-cover.ts";

const RING = 3,
  LAMP = 4,
  CHUNK = 24,
  SEEN = 160,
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
export const visibleAt = (x: number, y: number, cx: number, cy: number, far: number): boolean =>
  Math.hypot(x - cx, y - cy) < far;
export const stretches = ({ far, kind, z, low }: Path): [from: number, to: number][] => {
  const out: [number, number][] = [],
    shut = (k: number): boolean => kind[k] === TUNNEL && (!z || !low || covered(low[k], z[k]));
  for (let k = 1, start = -1; k < kind.length; k += 1) {
    if (shut(k) && start < 0) start = k;
    if (start >= 0 && (!shut(k) || k === kind.length - 1)) {
      if (far[k] - far[start] > RING) out.push([far[start], far[shut(k) ? k : k - 1]]);
      start = -1;
    }
  }
  return out;
};
export const chunksOf = (path: Path): [number, number][] => {
  const out: [number, number][] = [];
  for (const [from, to] of stretches(path))
    for (let s = from; s < to; s += CHUNK) out.push([s, Math.min(to, s + CHUNK)]);
  return out;
};
export const tubeOf = (path: Path, span?: [number, number]): { at: number[]; colour: number[]; index: number[] } => {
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
  for (const [from, to] of span ? [span] : stretches(path)) {
    let last = -1,
      deck = -1;
    const n = Math.ceil((to - from) / RING);
    for (let k = 0; k <= n; k += 1) {
      const s = from + ((to - from) * k) / n,
        first = at.length / 3;
      for (const [off, up] of WALL) put(s, off, up, STONE, GLOW[k % LAMP] * (up < 0 ? 0.35 : up > 4 ? 0.7 : 1));
      if (last >= 0)
        for (let q = 0; q < WALL.length - 1; q += 1) quad(last + q, first + q, first + q + 1, last + q + 1);
      last = first;
      const floor = at.length / 3;
      put(s, -2.2, -0.17, STONE, 0.22);
      put(s, 2.2, -0.17, STONE, 0.22);
      if (deck >= 0) quad(deck, deck + 1, floor + 1, floor);
      deck = floor;
      for (const side of [-0.7175, 0.7175]) {
        put(s, side - 0.036, -0.02, SHINE, 0.35);
        put(s, side + 0.036, -0.02, SHINE, 0.35);
      }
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
export const tubes = (scene: THREE.Scene, paths: Path[], at: { x: number; y: number }) => {
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    made: { mesh: THREE.Mesh; x: number; y: number }[] = [];
  for (const path of paths)
    for (const [from, to] of chunksOf(path)) {
      const { at, colour, index } = tubeOf(path, [from, to]);
      if (!at.length) continue;
      const g = new THREE.BufferGeometry()
          .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
          .setAttribute("color", new THREE.Float32BufferAttribute(colour, 3))
          .setIndex(index),
        mesh = new THREE.Mesh(g, paint),
        p = spot(path, (from + to) / 2);
      mesh.visible = false;
      scene.add(mesh);
      made.push({ mesh, x: p.x, y: p.y });
    }
  return {
    step: (): void => {
      for (const { mesh, x, y } of made) mesh.visible = visibleAt(x, y, at.x, at.y, SEEN);
    },
  };
};
