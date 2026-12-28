import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Object3D, SkinnedMesh } from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { type Pose, POSES } from "./statues.ts";

interface Whole {
  v: Float32Array;
  n: number[];
  index: Uint32Array;
}
interface Thin {
  v: number[];
  n: number[];
  t: number[];
}
const isMesh = (o: Object3D): o is SkinnedMesh => "isMesh" in o && Boolean(o.isMesh);
globalThis.document = {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }),
} as unknown as Document;
const at = (b: Object3D) => b.getWorldPosition(new Vector3()),
  next: Record<string, string> = {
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
const turned = (bone: Object3D, q: Quaternion) => {
  const parent = bone.parent;
  if (!parent) throw new Error("no parent");
  const up = parent.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(up.clone().invert().multiply(q).multiply(up));
  bone.updateWorldMatrix(false, true);
};
const posed = (root: Object3D, { ways, head = [0, 0], grip = {} }: Pose) => {
  const bone = (n: string): Object3D => {
    const found = root.getObjectByName(`Bip01_${n}`);
    if (!found) throw new Error("no bone");
    return found;
  };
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
const baked = (root: Object3D): Whole => {
  const spots = new Map<string, number>(),
    v: number[] = [],
    n: number[] = [],
    index: number[] = [];
  root.updateMatrixWorld(true);
  root.traverse((m) => {
    if (!isMesh(m)) return;
    const skeleton = m.skeleton;
    if (!skeleton) throw new Error("no skeleton");
    skeleton.update();
    const boneMatrices = skeleton.boneMatrices;
    if (!boneMatrices) throw new Error("no bone matrices");
    const g = m.geometry,
      p = new Vector3(),
      q = new Vector3(),
      bones = g.attributes.skinIndex,
      weight = g.attributes.skinWeight,
      one = new Matrix4(),
      sum = new Matrix4();
    const corner = (k: number) => {
      sum.elements.fill(0);
      for (let j = 0; j < 4; j += 1) {
        const w = weight.getComponent(k, j);
        if (w) {
          one.fromArray(boneMatrices, bones.getComponent(k, j) * 16);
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
      if (at === undefined) throw new Error("no vertex");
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
const thinned = ({ v, n, index }: Whole, most: number, error: number): Thin => {
  const [kept] = MeshoptSimplifier.simplify(index, v, 3, most * 3, error, ["Prune"]),
    ids = [...new Set(kept)],
    to = new Map<number, number>(ids.map((k, i): [number, number] => [k, i]));
  return {
    v: ids.flatMap((k) => [0, 1, 2].map((c) => Math.round(v[k * 3 + c] * 1000) / 1000)),
    n: ids.flatMap((k) => {
      const l = Math.hypot(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]) || 1;
      return [0, 1, 2].map((c) => Math.round((n[k * 3 + c] / l) * 100) / 100);
    }),
    t: [...kept].map((k) => {
      const at = to.get(k);
      if (at === undefined) throw new Error("no index");
      return at;
    }),
  };
};
await MeshoptSimplifier.ready;
const out: Record<string, { near: Thin; far: Thin }> = {};
for (const [name, pose] of Object.entries(POSES)) {
  const file = readFileSync(`${process.argv[2]}/${pose.body}.fbx`),
    bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  if (!(bytes instanceof ArrayBuffer)) throw new Error("no buffer");
  const root = new FBXLoader().parse(bytes, "");
  root.updateMatrixWorld(true);
  posed(root, pose);
  const whole = baked(root);
  out[name] = { near: thinned(whole, pose.most ?? 4500, 0.01), far: thinned(whole, 300, 0.2) };
  console.log(name, whole.index.length / 3, out[name].near.t.length / 3, out[name].far.t.length / 3);
}
writeFileSync(new URL("./statues.json", import.meta.url), JSON.stringify(out));
