import { statSync, writeFileSync } from "node:fs";
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { writer } from "../../../tools/models/glb.ts";
import { heap, io } from "./gltf-source.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  DARK = "#17191c",
  PAINT = 128,
  PLAIN = 0;
interface HelmetShape {
  front: number;
  back: number;
  wide: number;
  long: number;
  high: number;
  holes: (a: number, z: number) => boolean;
  peak?: boolean;
}
const rim = (z: number, front: number, back: number) => front + (back - front) * (0.5 - z / 2);
const SHAPES: Record<string, HelmetShape> = {
  vent: {
    front: 0.16,
    back: -0.3,
    wide: 1.13,
    long: 1.24,
    high: 1.17,
    holes: (a: number, z: number) => a % 4 === 2 && a > 3 && a < 21 && Math.abs(Math.abs(z) - 0.42) < 0.32,
  },
  town: {
    front: 0.08,
    back: -0.36,
    wide: 1.13,
    long: 1.15,
    high: 1.12,
    holes: (a: number, z: number) => (a === 9 || a === 14) && Math.abs(Math.abs(z) - 0.45) < 0.16,
  },
  bowl: {
    front: 0.12,
    back: -0.22,
    wide: 1.15,
    long: 1.17,
    high: 1.15,
    holes: (a: number, z: number) => [7, 8, 15, 16].includes(a) && Math.abs(z) < 0.13,
    peak: true,
  },
};
const list = [];
for (const [id, shape] of Object.entries(SHAPES)) {
  for (const level of ["near", "far"]) {
    const fine = level === "near",
      h = heap(),
      rgb = new Color(),
      n = new Vector3(),
      v = new Vector3();
    const add = (g: BufferGeometry, colour: string, kind: number) => {
      rgb.set(colour);
      const tone = [rgb.r, rgb.g, rgb.b].map((c) => Math.round(c * 255)),
        P = g.attributes.position,
        N = g.attributes.normal,
        at = (k: number) => {
          const q = g.index ? g.index.getX(k) : k;
          return h.point(
            v.fromBufferAttribute(P, q).toArray(),
            n.fromBufferAttribute(N, q).normalize().toArray(),
            tone,
            kind,
            0,
          );
        };
      for (let k = 0; k < (g.index?.count ?? P.count); k += 3) h.face(at(k), at(k + 1), at(k + 2));
    };
    const dome = (grow: number, inside: boolean) => {
      const g = new SphereGeometry(1, fine ? 48 : 16, fine ? 28 : 10).rotateX(Math.PI / 2),
        P = g.attributes.position;
      for (let k = 0; k < P.count; k += 1) {
        v.fromBufferAttribute(P, k);
        const low = rim(v.z, shape.front, shape.back),
          y = Math.max(v.y, low),
          side = Math.sqrt(Math.max(0, 1 - Math.max(0, y) ** 2)) / (Math.hypot(v.x, v.z) || 1);
        P.setXYZ(k, v.x * side * shape.wide * grow, y * shape.high * grow, v.z * side * shape.long * grow);
      }
      g.computeVertexNormals();
      const flat = g.toNonIndexed(),
        Q = flat.attributes.position,
        parts: Record<string, number[]> = { shell: [], hole: [] },
        mid = new Vector3(),
        lane = (p: Vector3) => Math.floor((Math.atan2(p.y, p.x) / Math.PI) * 24 + 1e-6);
      for (let k = 0; k < Q.count; k += 3) {
        mid.set(0, 0, 0);
        for (let q = 0; q < 3; q += 1) mid.add(v.fromBufferAttribute(Q, k + q));
        mid.divideScalar(3);
        parts[
          fine && !inside && mid.y > shape.front && shape.holes(lane(mid), mid.z / shape.long) ? "hole" : "shell"
        ].push(k);
      }
      for (const [name, faces] of Object.entries(parts)) {
        const out = new BufferGeometry();
        for (const a of ["position", "normal"]) {
          const data: number[] = [];
          for (const k of faces)
            for (const q of inside ? [0, 2, 1] : [0, 1, 2])
              for (let c = 0; c < 3; c += 1)
                data.push(flat.attributes[a].array[(k + q) * 3 + c] * (a === "normal" && inside ? -1 : 1));
          out.setAttribute(a, new BufferAttribute(new Float32Array(data), 3));
        }
        if (faces.length)
          add(out, inside || name === "hole" ? DARK : "#ffffff", inside || name === "hole" ? PLAIN : PAINT);
      }
    };
    dome(1, false);
    if (fine) dome(0.93, true);
    if (shape.peak)
      add(
        new TorusGeometry(0.98, 0.09, 5, fine ? 14 : 6, Math.PI * 0.7)
          .applyMatrix4(new Matrix4().makeRotationZ(Math.PI * 0.15))
          .applyMatrix4(new Matrix4().makeScale(1, 1, 0.3))
          .applyMatrix4(new Matrix4().makeRotationX(Math.PI / 2))
          .applyMatrix4(new Matrix4().makeTranslation(0, shape.front * shape.high + 0.06, 0.24)),
        "#ffffff",
        PAINT,
      );
    for (const s of fine ? [1, -1] : [])
      for (const z of [0.42, -0.38])
        add(
          new TubeGeometry(
            new CatmullRomCurve3([
              new Vector3(s * 0.98, rim(z, shape.front, shape.back) * shape.high + 0.04, z),
              new Vector3(s * 1.03, -0.62, z * 0.3 + 0.1),
              new Vector3(s * 0.72, -1.12, 0.36),
              new Vector3(0, -1.42, 0.5),
            ]),
            8,
            0.028,
            4,
          ),
          DARK,
          PLAIN,
        );
    const path = `${to}/rides/helmet-${id}-${level}.glb`,
      tris = await write(
        path,
        new Float32Array(h.at),
        new Float32Array(h.up),
        { COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true] },
        new Uint32Array(h.index),
      );
    console.log(id, level, tris, "tris", (statSync(path).size / 1e3).toFixed(0), "KB");
  }
  list.push({ id: `helmet-${id}`, paints: true, long: 1, wide: 1, tall: 1, front: 1, rear: -1 });
}
writeFileSync(`${to}/rides/helmets.json`, JSON.stringify(list));
