import { Matrix4, Vector3 } from "three";
import { sideways } from "../../buildings/landmarks/wall-bands.ts";
import type { Terrace } from "./terrace-heights.ts";

interface Place {
  x: number;
  y: number;
  z: number;
  turn: number;
}
const DEEP = 0.5,
  BEHIND = 3,
  WHITE = [1, 1, 1];
type Corner = [x: number, y: number, z: number];

export const walkOf = ({ line, walk, cheeks }: Terrace, { x, y, z, turn }: Place) => {
  const into = new Matrix4().makeRotationY(turn).setPosition(x, z, -y).invert(),
    side = sideways(line.map((p) => [...p])),
    inner = line.map((p): Corner => [p[0], p[1], p[BEHIND]]),
    outer = line.map((p, k): Corner => [p[0] - side[k][0] * walk, p[1] - side[k][1] * walk, p[BEHIND]]),
    down = ([a, b, c]: Corner): Corner => [a, b, c - DEEP],
    heads = new Set(cheeks.map(([p]) => p.slice(0, 2).join())),
    made = { position: [] as number[], normal: [] as number[], color: [] as number[], index: [] as number[] };
  const face = (corners: readonly Corner[]): void => {
    const at = corners.map(([a, b, c]) => new Vector3(a, c, -b).applyMatrix4(into)),
      way = at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0])).normalize(),
      first = made.position.length / 3;
    for (const p of at) {
      made.position.push(...p.toArray());
      made.normal.push(...way.toArray());
      made.color.push(...WHITE);
    }
    made.index.push(...[0, 1, 2, 0, 2, 3].map((k) => first + k));
  };
  for (let k = 1; k < line.length; k += 1) {
    const [a, b] = [k - 1, k];
    if ([a, b].every((q) => heads.has(line[q].slice(0, 2).join()))) continue;
    face([inner[a], inner[b], outer[b], outer[a]]);
    face([outer[a], outer[b], down(outer[b]), down(outer[a])]);
  }
  for (const [k, a, b] of [
    [0, inner, outer],
    [line.length - 1, outer, inner],
  ] as const)
    face([a[k], b[k], down(b[k]), down(a[k])]);
  return made;
};
