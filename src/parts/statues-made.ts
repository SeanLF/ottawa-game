// @ts-nocheck
/**
 * Bakes the figures of statues: a free body of Microsoft Rocketbox (MIT) is put into its pose, joined and thinned out, and only the shape is kept. usage: node statues-made.ts <folder with the .fbx files>
 * From github.com/microsoft/Microsoft-Rocketbox, Assets/Avatars/Professions/<body>/Export/<body>.fbx. Figure space: y up, looks along +z, its left hand at +x, one is a metre.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import { Matrix4, Quaternion, Vector3 } from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { POSES } from "./statues.ts";

globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) };
const at = (b) => b.getWorldPosition(new Vector3()),
  next = {
    Spine: "Spine1",
    Spine1: "Spine2",
    Spine2: "Neck",
    Neck: "Head",
    Clavicle: "UpperArm",
    UpperArm: "Forearm",
    Forearm: "Hand",
    Hand: "Finger2",
    Thigh: "Calf",
    Calf: "Foot",
    Foot: "Toe0",
  };
const turned = (bone, q) => {
  const up = bone.parent.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(up.clone().invert().multiply(q).multiply(up));
  bone.updateWorldMatrix(false, true);
};
const posed = (root, { ways, head = [0, 0], grip = {} }) => {
  const bone = (n) => root.getObjectByName(`Bip01_${n}`);
  for (const [n, way] of Object.entries(ways)) {
    const side = /^[LR]_/.test(n) ? n.slice(0, 2) : "",
      b = bone(n),
      tip = bone(side + next[n.slice(side.length)]);
    turned(b, new Quaternion().setFromUnitVectors(at(tip).sub(at(b)).normalize(), new Vector3(...way).normalize()));
  }
  turned(bone("Head"), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (head[0] * Math.PI) / 180));
  turned(bone("Head"), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (head[1] * Math.PI) / 180));
  for (const [side, far] of Object.entries(grip)) {
    const hand = bone(`${side}_Hand`),
      along = at(bone(`${side}_Finger2`))
        .sub(at(hand))
        .normalize(),
      across = at(bone(`${side}_Finger1`))
        .sub(at(bone(`${side}_Finger4`)))
        .normalize(),
      axis = across.clone().multiplyScalar(side === "L" ? 1 : -1);
    if (along.lengthSq() === 0) continue;
    for (const f of [1, 2, 3, 4])
      for (const j of ["", "1", "2"])
        turned(bone(`${side}_Finger${f}${j}`), new Quaternion().setFromAxisAngle(axis, (far * Math.PI) / 180));
  }
};
const baked = (root) => {
  const spots = new Map(),
    v = [],
    n = [],
    index = [];
  root.updateMatrixWorld(true);
  root.traverse((m) => {
    if (!m.isMesh) return;
    m.skeleton?.update();
    const g = m.geometry,
      p = new Vector3(),
      q = new Vector3(),
      bones = g.attributes.skinIndex,
      weight = g.attributes.skinWeight,
      one = new Matrix4(),
      sum = new Matrix4();
    const corner = (k) => {
      sum.elements.fill(0);
      for (let j = 0; j < 4; j += 1) {
        const w = weight.getComponent(k, j);
        if (w) {
          one.fromArray(m.skeleton.boneMatrices, bones.getComponent(k, j) * 16);
          one.elements.forEach((e, i) => {
            sum.elements[i] += e * w;
          });
        }
      }
      const whole = new Matrix4()
        .multiplyMatrices(m.matrixWorld, m.bindMatrixInverse)
        .multiply(sum)
        .multiply(m.bindMatrix);
      p.fromBufferAttribute(g.attributes.position, k).applyMatrix4(whole).multiplyScalar(0.01);
      q.fromBufferAttribute(g.attributes.normal, k).transformDirection(whole);
      const key = p
        .toArray()
        .map((c) => Math.round(c * 2000))
        .join();
      if (!spots.has(key)) {
        spots.set(key, v.length / 3);
        v.push(...p);
        n.push(0, 0, 0);
      }
      const at = spots.get(key);
      n[at * 3] += q.x;
      n[at * 3 + 1] += q.y;
      n[at * 3 + 2] += q.z;
      return at;
    };
    for (let k = 0; k < g.attributes.position.count; k += 3) {
      const t = [corner(k), corner(k + 1), corner(k + 2)];
      if (new Set(t).size === 3) index.push(...t);
    }
  });
  const low = Math.min(...v.filter((_, k) => k % 3 === 1));
  return { v: new Float32Array(v.map((c, k) => (k % 3 === 1 ? c - low : c))), n, index: new Uint32Array(index) };
};
const thinned = ({ v, n, index }, most, error) => {
  const [kept] = MeshoptSimplifier.simplify(index, v, 3, most * 3, error, ["Prune"]),
    ids = [...new Set(kept)],
    to = new Map(ids.map((k, i) => [k, i]));
  return {
    v: ids.flatMap((k) => [0, 1, 2].map((c) => Math.round(v[k * 3 + c] * 1000) / 1000)),
    n: ids.flatMap((k) => {
      const l = Math.hypot(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]) || 1;
      return [0, 1, 2].map((c) => Math.round((n[k * 3 + c] / l) * 100) / 100);
    }),
    t: [...kept].map((k) => to.get(k)),
  };
};
await MeshoptSimplifier.ready;
const out = {};
for (const [name, pose] of Object.entries(POSES)) {
  const file = readFileSync(`${process.argv[2]}/${pose.body}.fbx`),
    root = new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
  root.updateMatrixWorld(true);
  posed(root, pose);
  const whole = baked(root);
  out[name] = { near: thinned(whole, pose.most ?? 4500, 0.01), far: thinned(whole, 300, 0.2) };
  console.log(name, whole.index.length / 3, out[name].near.t.length / 3, out[name].far.t.length / 3);
}
writeFileSync(new URL("./statues.json", import.meta.url), JSON.stringify(out));
