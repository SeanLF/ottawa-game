// @ts-nocheck
import { Document, Logger } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { io } from "../people/source.ts";
import rules from "./parts.json" with { type: "json" };

const WIDE = rules.metres,
  short = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767),
  byte = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127),
  flat = (list, f) => list.flatMap((p) => p.map(f));
/** Shares in whole parts of 255 that still make up the whole. */
const parted = (w) => {
  const out = w.map((v) => Math.round(v * 255));
  out[out.indexOf(Math.max(...out))] += 255 - out.reduce((a, b) => a + b, 0);
  return out;
};
/** The sheet he is painted on: the body that the top comes from, that of the trousers, a narrow strip with the neck on its side, and the head over the loose strands of its hair. */
const { top, trousers, neck, head } = rules.cells,
  [high, low] = rules.neck,
  body =
    ([x, w]) =>
    ([u, v]) => [x + u * w, v],
  round = ([u, v]) => [neck[0] + ((v - high) / (low - high)) * neck[1], u];
const PLACE = {
  top: body(top),
  open: body(top),
  arms: body(top),
  trousers: body(trousers),
  legs: body(trousers),
  hair: ([u, v]) => [head[0] + u * head[1], v / 2],
  loose: ([u, v]) => [head[0] + u * head[1], v / 2],
  strands: ([u, v]) => [head[0] + u * head[1], (1 + v) / 2],
  neck: round,
  nape: round,
};
/** Writes the pieces of one person as one file: `shapes` in centimetres, and the lie of the head, see join.ts. */
export const packs = async ({ shapes, off, way }, out) => {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)),
    buffer = doc.createBuffer(),
    scene = doc.createScene(),
    acc = (type, array, norm = false) =>
      doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
  const add = (name, p) => scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
  for (const [name, m] of Object.entries(shapes)) {
    const [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(m.t.flat()), true, true),
      order = (list) => {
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
              (m.to ? order(m.to) : Array(count).fill([0, 0])).flatMap((p) => p.map((v) => Math.round(v * 65535))),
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
