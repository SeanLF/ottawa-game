import * as THREE from "three";
import type { Edges } from "../../core/room.ts";
import type { Solid } from "../../core/solids.ts";

const LONG = 2.4,
  HIGH = 1.05,
  OFF = 1e4,
  TIMBER = [0.36, 0.21, 0.1],
  RED = [0.5, 0.01, 0.016],
  WHITE = [0.8, 0.78, 0.74];
export type Bar = readonly [x: number, y: number, z: number, turn: number];
const walls = (all: readonly (readonly number[])[], high: number, base: (k: number) => number): Edges => ({
  edges: Float32Array.from(all.flatMap(([ax, ay, bx, by], k) => [ax, ay, bx, by, 0, high, base(k), 0])),
});
const solid = (near: Edges, holds: Solid["holds"]): Solid => ({
  top: () => -Infinity,
  under: () => Infinity,
  near: () => near,
  holds,
});
/** What stops everybody: the barrier itself. */
export const barsOf = (bars: readonly Bar[]): Solid =>
  solid(
    walls(
      bars.map(([x, y, , turn]) => {
        const c = (Math.cos(turn) * LONG) / 2,
          s = (Math.sin(turn) * LONG) / 2;
        return [x - c, y - s, x + c, y + s];
      }),
      HIGH - 0.4,
      (k) => bars[k][2],
    ),
    () => false,
  );
/** What stops only wheels and hooves: the edge of the crowd. */
export const edgeOf = (rim: readonly (readonly number[])[], holds: Solid["holds"]): Solid =>
  solid(
    walls(rim, OFF, () => 0),
    holds,
  );
/** Timber trestles with two red and white boards, where a street comes to the crowd. */
export const barriers = (bars: readonly Bar[]): THREE.InstancedMesh => {
  const at: number[] = [],
    up: number[] = [],
    colour: number[] = [],
    index: number[] = [],
    box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: number[], lean = 0): void => {
      for (const [n, corners] of [
        [
          [0, 0, 1],
          [
            [x0, y0, z1],
            [x1, y0, z1],
            [x1, y1, z1],
            [x0, y1, z1],
          ],
        ],
        [
          [0, 0, -1],
          [
            [x1, y0, z0],
            [x0, y0, z0],
            [x0, y1, z0],
            [x1, y1, z0],
          ],
        ],
        [
          [0, 1, 0],
          [
            [x0, y1, z1],
            [x1, y1, z1],
            [x1, y1, z0],
            [x0, y1, z0],
          ],
        ],
        [
          [1, 0, 0],
          [
            [x1, y0, z1],
            [x1, y0, z0],
            [x1, y1, z0],
            [x1, y1, z1],
          ],
        ],
        [
          [-1, 0, 0],
          [
            [x0, y0, z0],
            [x0, y0, z1],
            [x0, y1, z1],
            [x0, y1, z0],
          ],
        ],
      ] as [number[], number[][]][]) {
        const k = at.length / 3;
        for (const [x, y, z] of corners) {
          at.push(x, y, z + lean * (HIGH - y));
          up.push(...n);
          colour.push(...tone);
        }
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    };
  for (const x of [-LONG / 2 + 0.22, LONG / 2 - 0.3])
    for (const lean of [-0.3, 0.3]) box(x, 0, -0.03, x + 0.08, HIGH, 0.03, TIMBER, lean);
  for (const [low, tall] of [
    [0.78, 0.24],
    [0.42, 0.16],
  ])
    for (let k = 0; k < 8; k += 1)
      box(
        -LONG / 2 + (k * LONG) / 8,
        low,
        -0.07,
        -LONG / 2 + ((k + 1) * LONG) / 8,
        low + tall,
        0.07,
        (k + (low > 0.6 ? 0 : 1)) % 2 ? WHITE : RED,
      );
  const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
      .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
      .setAttribute("color", new THREE.Float32BufferAttribute(colour, 3))
      .setIndex(index),
    mesh = Object.assign(
      new THREE.InstancedMesh(
        geometry,
        new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
        bars.length,
      ),
      { name: "street barriers", receiveShadow: true, castShadow: true },
    ),
    place = new THREE.Matrix4();
  bars.forEach(([x, y, z, turn], k) => {
    mesh.setMatrixAt(k, place.makeRotationY(turn).setPosition(x, z, -y));
  });
  mesh.computeBoundingSphere();
  return mesh;
};
