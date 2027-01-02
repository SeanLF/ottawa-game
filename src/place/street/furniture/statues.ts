import { BufferAttribute, BufferGeometry } from "three";
import { join as joined } from "../../../base/drawing/shape.ts";
import raw from "../../buildings/landmarks/figures.json" with { type: "json" };
import { block, painted } from "./shape-primitives.ts";

interface Thin {
  v: number[];
  n: number[];
  t: number[];
}
const poses = raw as unknown as Record<string, { near: Thin; far: Thin }>,
  BRONZE = "#54443a",
  STONE = "#9d958a",
  highOf = ({ v }: Thin) => {
    let high = 0;
    for (let k = 1; k < v.length; k += 3) high = Math.max(high, v[k]);
    return high || 1;
  },
  figure = ({ v, n, t }: Thin, scale: number, up: number, at: [number, number, number] = [0, 0, 0], turn = 0) => {
    const [ox, oy, oz] = at,
      c = Math.cos(turn),
      s = Math.sin(turn),
      g = new BufferGeometry(),
      points = new Float32Array(v.length),
      normals = new Float32Array(v.length);
    for (let k = 0; k < v.length; k += 3) {
      const x = v[k] * scale,
        y = v[k + 1] * scale + up,
        z = v[k + 2] * scale;
      points[k] = x * c + z * s + ox;
      points[k + 1] = y + oy;
      points[k + 2] = -x * s + z * c + oz;
      normals[k] = n[k] * c + n[k + 2] * s;
      normals[k + 1] = n[k + 1];
      normals[k + 2] = -n[k] * s + n[k + 2] * c;
    }
    g.setAttribute("position", new BufferAttribute(points, 3));
    g.setAttribute("normal", new BufferAttribute(normals, 3));
    g.setIndex(t);
    return painted(g, BRONZE);
  },
  plinth = (wide: number, high: number, tone = STONE) =>
    joined([
      block([wide + 0.16, 0.12, wide + 0.16], [0, 0.06, 0], tone),
      block([wide, high - 0.18, wide], [0, 0.12 + (high - 0.18) / 2, 0], tone),
      block([wide + 0.1, 0.06, wide + 0.1], [0, high - 0.03, 0], tone),
    ]),
  stand = (name: string, fine: boolean) => {
    const thin = poses[name][fine ? "near" : "far"],
      scale = 1.85 / highOf(thin);
    return joined([plinth(0.75, 0.95), figure(thin, scale, 0.95)]);
  },
  bust = (fine: boolean) => {
    const thin = poses.bust[fine ? "near" : "far"],
      scale = 0.73 / highOf(thin);
    return joined([plinth(0.5, 1.35), figure(thin, scale, 1.35)]);
  };
export const statues = {
  statue_man: (fine: boolean) => stand("standing_man", fine),
  statue_woman: (fine: boolean) => stand("standing_woman", fine),
  statue_lapel: (fine: boolean) => stand("lapel", fine),
  statue_book: (fine: boolean) => stand("book", fine),
  bust_chest: bust,
};
