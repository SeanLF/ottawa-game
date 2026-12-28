// @ts-nocheck
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { Matrix3, Matrix4, Vector3 } from "three";

const lib = new URL("../../node_modules/three/examples/jsm/libs/draco/gltf/", import.meta.url).pathname,
  box = { exports: {} };
new Function("module", "exports", "require", "__dirname", "__filename", readFileSync(`${lib}draco_decoder.js`, "utf8"))(
  box,
  box.exports,
  createRequire(import.meta.url),
  lib,
  "",
);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder": await box.exports(),
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});
export const linear = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
export const shellOf = async (file) => {
  const at = [],
    up = [],
    tone = [],
    part = [],
    index = [],
    v = new Vector3(),
    m = new Matrix4(),
    way = new Matrix3();
  for (const node of (await io.read(file)).getRoot().listNodes()) {
    way.getNormalMatrix(m.fromArray(node.getWorldMatrix()));
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const base = at.length / 3,
        P = p.getAttribute("POSITION"),
        C = p.getAttribute("COLOR_0"),
        N = p.getAttribute("NORMAL"),
        W = p.getAttribute("_PART"),
        I = p.getIndices();
      for (let k = 0; k < P.getCount(); k += 1) {
        at.push(...v.fromArray(P.getElement(k, [])).applyMatrix4(m).toArray());
        up.push(...(N ? v.fromArray(N.getElement(k, [])).applyMatrix3(way).normalize().toArray() : [0, 1, 0]));
        tone.push(...(C ? C.getElement(k, []) : [1, 1, 1, 0]));
        part.push(W ? W.getScalar(k) : 0);
      }
      for (let k = 0; k < I.getCount(); k += 1) index.push(base + I.getScalar(k));
    }
  }
  return { at, up, tone, part, index };
};
export const without = ({ at, tone, index }, gone) => {
  const kept = [];
  for (let k = 0; k < index.length; k += 3) {
    const c = index.slice(k, k + 3),
      colour = tone.slice(c[0] * 4, c[0] * 4 + 3).map((v) => Math.round(v * 255));
    if (
      !gone(
        colour,
        c.map((q) => at.slice(q * 3, q * 3 + 3)),
      )
    )
      kept.push(...c);
  }
  return kept;
};
export const truckBox = (_, corners) => corners.every(([, y, z]) => y > 1.24 && z < 2);
export const bareTruck = (shell) => ({ ...shell, index: without(shell, truckBox) });
export const heap = () => {
  const at = [],
    up = [],
    tone = [],
    part = [],
    index = [],
    known = new Map();
  const point = (p, n, colour, kind, own = 0) => {
    const tag = [
      ...p.map((v) => Math.round(v * 2e4)),
      ...n.map((v) => Math.round(v * 200)),
      ...colour,
      kind,
      own,
    ].join();
    let k = known.get(tag);
    if (k === undefined) {
      k = at.length / 3;
      known.set(tag, k);
      at.push(...p);
      up.push(...n);
      tone.push(...colour, kind);
      part.push(own);
    }
    return k;
  };
  return {
    at,
    up,
    tone,
    part,
    index,
    point,
    face: (a, b, c) => {
      if (a !== b && b !== c && a !== c) index.push(a, b, c);
    },
  };
};
