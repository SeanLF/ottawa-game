import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { heap } from "./source.ts";

export interface AddOptions {
  kind?: number;
  part?: number;
  m?: Matrix4;
}
export interface TubeOptions extends AddOptions {
  thin?: number;
  sides?: number;
}
export interface BoxOptions extends AddOptions {
  rx?: number;
}
export const PART = { roll: 1, carFront: 2, crank: 3, pedalLeft: 4, pedalRight: 5, bars: 6, front: 7, seat: 8 };
export const KIND = { plain: 0, glass: 64, paint: 128, lamp: 191, brake: 255 };
export const RUBBER = "#16171a",
  STEEL = "#9aa0a5",
  DARK = "#24272b",
  LEATHER = "#4a2f1e",
  WOOD = "#8a6239",
  WICKER = "#a27b4c",
  IRON = "#2b2c2e";
export const p3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const builder = (fine: boolean) => {
  const h = heap(),
    rgb = new Color(),
    n = new Vector3(),
    v = new Vector3();
  const add = (
    g: BufferGeometry,
    colour: ColorRepresentation,
    { kind = KIND.plain, part = 0, m = new Matrix4() }: AddOptions = {},
  ) => {
    const own = g.clone().applyMatrix4(m),
      P = own.attributes.position,
      N = own.attributes.normal,
      count = own.index?.count ?? P.count,
      flip = m.determinant() < 0;
    rgb.set(colour);
    const tone = [rgb.r, rgb.g, rgb.b].map((c) => Math.round(c * 255)),
      corner = (k: number) => {
        const q = own.index ? own.index.getX(k) : k;
        return h.point(
          v.fromBufferAttribute(P, q).toArray(),
          n.fromBufferAttribute(N, q).normalize().toArray(),
          tone,
          kind,
          part,
        );
      };
    for (let k = 0; k < count; k += 3) {
      const [a, b, c] = [corner(k), corner(k + 1), corner(k + 2)];
      if (flip) h.face(a, c, b);
      else h.face(a, b, c);
    }
  };
  const tube = (points: Vector3[], r: number, colour: ColorRepresentation, o: TubeOptions = {}) => {
    if (points.length === 2) {
      const [a, b] = points,
        way = b.clone().sub(a),
        g = new CylinderGeometry(o.thin ?? r, r, way.length(), fine ? (o.sides ?? 10) : 5, 1);
      add(g, colour, {
        ...o,
        m: new Matrix4().compose(
          a.clone().add(b).multiplyScalar(0.5),
          new Quaternion().setFromUnitVectors(p3(0, 1, 0), way.normalize()),
          p3(1, 1, 1),
        ),
      });
      return;
    }
    add(
      new TubeGeometry(
        new CatmullRomCurve3(points, false, "centripetal"),
        fine ? points.length * 4 : points.length * 2,
        r,
        fine ? 8 : 4,
      ),
      colour,
      o,
    );
  };
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | readonly number[] = 1) =>
    new Matrix4().compose(
      p3(x, y, z),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
      typeof s === "number" ? p3(s, s, s) : p3(s[0], s[1], s[2]),
    );
  const box = (
    w: number,
    t: number,
    l: number,
    colour: ColorRepresentation,
    x: number,
    y: number,
    z: number,
    o: BoxOptions = {},
  ) => add(new BoxGeometry(w, t, l), colour, { ...o, m: at(x, y, z, o.rx ?? 0) });
  return { h, add, tube, at, box, fine };
};
export type Builder = ReturnType<typeof builder>;
export const prism = (
  b: Builder,
  line: number[][],
  x0: number,
  x1: number,
  colour: ColorRepresentation,
  o: AddOptions = {},
) =>
  b.add(
    new ExtrudeGeometry(new Shape(line.map(([z, y]) => new Vector2(z, y))), { depth: x1 - x0, bevelEnabled: false }),
    colour,
    { ...o, m: new Matrix4().makeBasis(p3(0, 0, 1), p3(0, 1, 0), p3(1, 0, 0)).setPosition(x0, 0, 0) },
  );
export const shell = (
  b: Builder,
  rows: Vector3[][],
  colour: ColorRepresentation,
  o: AddOptions = {},
  thick = 0.014,
) => {
  const wide = rows[0].length,
    make = (flip: boolean) => {
      const g = new BufferGeometry(),
        index: number[] = [];
      g.setAttribute(
        "position",
        new Float32BufferAttribute(
          rows.flat().flatMap((p) => p.toArray()),
          3,
        ),
      );
      for (let r = 0; r + 1 < rows.length; r += 1)
        for (let k = 0; k + 1 < wide; k += 1) {
          const a = r * wide + k,
            c = a + wide;
          index.push(...(flip ? [a, a + 1, c + 1, a, c + 1, c] : [a, c + 1, a + 1, a, c, c + 1]));
        }
      g.setIndex(index).computeVertexNormals();
      const P = g.attributes.position,
        N = g.attributes.normal;
      for (let k = 0; k < P.count; k += 1)
        P.setXYZ(
          k,
          P.getX(k) + (N.getX(k) * thick) / 2,
          P.getY(k) + (N.getY(k) * thick) / 2,
          P.getZ(k) + (N.getZ(k) * thick) / 2,
        );
      return g;
    };
  for (const flip of [true, false]) b.add(make(flip), colour, o);
};
export const runners = (
  b: Builder,
  x: number,
  z0: number,
  z1: number,
  top: number,
  part: number,
  colour: ColorRepresentation,
  curl = 0.42,
) => {
  for (const s of [1, -1]) {
    b.tube(
      [
        p3(s * x, 0.05, z0),
        p3(s * x, 0.03, (z0 + z1) / 2),
        p3(s * x, 0.035, z1 - 0.2),
        p3(s * x, 0.13, z1 + 0.06),
        p3(s * x, curl, z1 + 0.14),
      ],
      0.026,
      IRON,
      { part },
    );
    b.box(0.05, 0.07, z1 - z0 - 0.15, colour, s * x, 0.085, (z0 + z1) / 2 - 0.08, { part });
    for (const t of [0.2, 0.8])
      b.tube([p3(s * x, 0.09, z0 + (z1 - z0) * t), p3(s * (x - 0.05), top, z0 + (z1 - z0) * t)], 0.026, colour, {
        part,
        sides: 6,
      });
  }
  for (const t of [0.2, 0.8]) b.box(x * 2 + 0.06, 0.07, 0.08, colour, 0, top - 0.02, z0 + (z1 - z0) * t, { part });
};
