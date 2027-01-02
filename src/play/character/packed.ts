import { Document, type GLTF, Logger, type TypedArray } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { io } from "../../life/people/gltf-source.ts";
import rules from "./parts.json" with { type: "json" };

export interface RawShape {
  v: number[][];
  n: number[][];
  uv: number[][];
  j: number[][];
  w: number[][];
  t: number[][];
  to?: number[][];
}
export interface RawBody {
  shapes: Record<string, RawShape>;
  off: number[][][];
  way: number[][][];
}
type Point = number[];
type Place = (p: Point) => Point;
const WIDE = rules.metres,
  short = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 32767),
  byte = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 127),
  flat = <T>(list: T[][], f: (v: T) => number): number[] => list.flatMap((p) => p.map(f));
const parted = (w: Point): number[] => {
  const out = w.map((v) => Math.round(v * 255));
  out[out.indexOf(Math.max(...out))] += 255 - out.reduce((a, b) => a + b, 0);
  return out;
};
const { top, trousers, neck, head } = rules.cells,
  [high, low] = rules.neck,
  body =
    ([x, w]: Point): Place =>
    ([u, v]: Point) => [x + u * w, v],
  round: Place = ([u, v]) => [neck[0] + ((v - high) / (low - high)) * neck[1], u];
const PLACE: Record<string, Place> = {
  top: body(top),
  open: body(top),
  arms: body(top),
  trousers: body(trousers),
  legs: body(trousers),
  hair: ([u, v]: Point) => [head[0] + u * head[1], v / 2],
  loose: ([u, v]: Point) => [head[0] + u * head[1], v / 2],
  strands: ([u, v]: Point) => [head[0] + u * head[1], (1 + v) / 2],
  neck: round,
  nape: round,
};
export const packs = async ({ shapes, off, way }: RawBody, out: string): Promise<void> => {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)),
    buffer = doc.createBuffer(),
    scene = doc.createScene(),
    acc = (type: GLTF.AccessorType, array: TypedArray, norm = false) =>
      doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
  const add = (name: string, p: ReturnType<typeof doc.createPrimitive>): void => {
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
  };
  for (const [name, m] of Object.entries(shapes) as [string, RawShape][]) {
    const [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(m.t.flat()), true, true),
      order = <T>(list: T[]): T[] => {
        const o = Array(count);
        list.forEach((v, k) => {
          if (remap[k] !== 0xffffffff) o[remap[k]] = v;
        });
        return o;
      };
    add(
      name,
      doc
        .createPrimitive()
        .setIndices(acc("SCALAR", new Uint16Array(m.t.flat().map((k) => remap[k]))))
        .setAttribute("POSITION", acc("VEC3", new Int16Array(flat(order(m.v), (v) => short(v / 100 / WIDE))), true))
        .setAttribute("NORMAL", acc("VEC3", new Int8Array(flat(order(m.n), byte)), true))
        .setAttribute(
          "TEXCOORD_0",
          acc(
            "VEC2",
            new Uint16Array(
              order(m.uv).flatMap((p) => PLACE[name](p).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 65535))),
            ),
            true,
          ),
        )
        .setAttribute(
          "TEXCOORD_1",
          acc(
            "VEC2",
            new Uint16Array(
              (m.to ? order(m.to) : Array<Point>(count).fill([0, 0])).flatMap((p) =>
                p.map((v) => Math.round(v * 65535)),
              ),
            ),
            true,
          ),
        )
        .setAttribute("JOINTS_0", acc("VEC4", new Uint8Array(order(m.j).flat())))
        .setAttribute("WEIGHTS_0", acc("VEC4", new Uint8Array(order(m.w).flatMap(parted)), true)),
    );
  }
  add(
    "map",
    doc
      .createPrimitive()
      .setMode(0)
      .setAttribute("POSITION", acc("VEC3", new Int16Array(flat(off.flat(), (v) => short(v / 100 / WIDE))), true))
      .setAttribute("NORMAL", acc("VEC3", new Int8Array(flat(way.flat(), byte)), true)),
  );
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(out, doc);
};
