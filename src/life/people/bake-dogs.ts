import { readFileSync, statSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import { AnimationMixer, Matrix4, MeshStandardMaterial, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type Extra, writer } from "../../../tools/models/glb.ts";
import { half } from "./body.ts";
import { io } from "./gltf-source.ts";

if (!globalThis.self) Object.assign(globalThis, { self: globalThis });
if (!globalThis.ProgressEvent) Object.assign(globalThis, { ProgressEvent: class extends Event {} });
const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  DOGS: Record<string, [string, number, string[]]> = {
    husky: ["husky/Husky.gltf", 0.86, ["Material", "Material.006"]],
    shiba: ["shibainu/ShibaInu.gltf", 0.62, ["Main"]],
  },
  CLIPS: Record<string, [string, number]> = {
    walk: ["Walk", 15],
    trot: ["Gallop", 15],
    stand: ["Idle", 7],
    sniff: ["Idle_2_HeadLow", 7],
  },
  FAR = 420,
  list: Record<string, unknown>[] = [];
await MeshoptSimplifier.ready;
for (const [id, [file, tall, painted]] of Object.entries(DOGS)) {
  const { scene, animations } = await new GLTFLoader().parseAsync(readFileSync(`${from}/${file}`, "utf8"), ""),
    meshes: SkinnedMesh[] = [],
    at: number[] = [],
    up: number[] = [],
    tone: number[] = [],
    joint: number[] = [],
    share: number[] = [],
    index: number[] = [],
    p = new Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o instanceof SkinnedMesh) meshes.push(o);
  });
  const { skeleton } = meshes[0],
    used = [
      ...new Set(
        meshes.flatMap((m) => {
          const J = m.geometry.attributes.skinIndex,
            W = m.geometry.attributes.skinWeight,
            out: number[] = [];
          for (let k = 0; k < J.count; k += 1)
            for (let q = 0; q < 4; q += 1) if (W.getComponent(k, q) > 0.01) out.push(J.getComponent(k, q));
          return out;
        }),
      ),
    ].sort((a, b) => a - b),
    mixer = new AnimationMixer(scene),
    high = Math.max(
      ...meshes.map((m) => {
        const A = m.geometry.attributes.position;
        let top = 0;
        for (let k = 0; k < A.count; k += 1)
          top = Math.max(top, m.applyBoneTransform(k, p.fromBufferAttribute(A, k)).applyMatrix4(m.matrixWorld).y);
        return top;
      }),
    ),
    size = tall / high,
    rows: number[][] = [],
    acts: Record<string, [number, number, number, number]> = {};
  for (const m of meshes) {
    const { position: P, normal: N, skinIndex: J, skinWeight: W } = m.geometry.attributes,
      base = at.length / 3,
      material = m.material,
      indexes = m.geometry.index;
    if (!P || !N || !J || !W || !indexes || !(material instanceof MeshStandardMaterial)) continue;
    const { name, color } = material,
      own = painted.includes(name);
    for (let k = 0; k < P.count; k += 1) {
      const best = [0, 1, 2, 3]
          .map((q) => [J.getComponent(k, q), W.getComponent(k, q)])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3),
        all = best.reduce((a, [, w]) => a + w, 0);
      at.push(P.getX(k), P.getY(k), P.getZ(k));
      up.push(N.getX(k), N.getY(k), N.getZ(k));
      tone.push(...(own ? [1, 1, 1] : [color.r, color.g, color.b]).map((c) => Math.round(c * 255)), own ? 128 : 0);
      for (let q = 0; q < 4; q += 1) {
        joint.push(q < 3 ? Math.max(0, used.indexOf(best[q][0])) : 0);
        share.push(q < 3 ? best[q][1] / all : 0);
      }
    }
    for (let k = 0; k < indexes.count; k += 1) index.push(base + indexes.getX(k));
  }
  const bone = new Matrix4(),
    scale = new Matrix4().makeScale(size, size, size);
  for (const [act, [clip, fps]] of Object.entries(CLIPS)) {
    const own = animations.find((a) => a.name === clip)!,
      many = Math.max(2, Math.round(own.duration * fps)),
      action = mixer.clipAction(own);
    action.reset().play();
    acts[act] = [rows.length, many, fps, 0];
    for (let k = 0; k < many; k += 1) {
      mixer.setTime((own.duration * k) / many);
      scene.updateMatrixWorld(true);
      rows.push(
        used.flatMap((b) => {
          const e = bone
            .copy(scale)
            .multiply(meshes[0].matrixWorld)
            .multiply(meshes[0].bindMatrixInverse)
            .multiply(skeleton.bones[b].matrixWorld)
            .multiply(skeleton.boneInverses[b])
            .multiply(meshes[0].bindMatrix).elements;
          return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]];
        }),
      );
    }
    action.stop();
  }
  const neck = skeleton.bones.findIndex((b) => /^Neck2/.test(b.name)),
    inverse = new Matrix4().copy(skeleton.boneInverses[neck]).invert(),
    rest = new Vector3().setFromMatrixPosition(inverse),
    row = (r: number[], b: number, v: Vector3): number[] => {
      const c = r.slice(used.indexOf(b) * 12, used.indexOf(b) * 12 + 12);
      return [0, 1, 2].map((q) => c[q * 4] * v.x + c[q * 4 + 1] * v.y + c[q * 4 + 2] * v.z + c[q * 4 + 3]);
    };
  const posed = (r: number[], k: number): number[] =>
    [0, 1, 2].reduce<number[]>(
      (sum, q) => {
        const w = share[k * 4 + q],
          c = joint[k * 4 + q] * 12;
        return sum.map(
          (v, y) =>
            v +
            w *
              (r[c + y * 4] * at[k * 3] +
                r[c + y * 4 + 1] * at[k * 3 + 1] +
                r[c + y * 4 + 2] * at[k * 3 + 2] +
                r[c + y * 4 + 3]),
        );
      },
      [0, 0, 0],
    );
  const paw = Array.from({ length: at.length / 3 }, (_, k) => k)
    .map((k): [number, number[]] => [k, posed(rows[acts.stand[0]], k)])
    .filter(([, q]) => q[0] > 0.02 && q[2] > 0.05)
    .sort((x, y) => x[1][1] - y[1][1])[0][0];
  for (const act of ["walk", "trot"]) {
    const [first, many, fps] = acts[act],
      z = Array.from({ length: many }, (_, k) => posed(rows[first + k], paw)),
      reach = Math.max(...z.map((q) => q[2])) - Math.min(...z.map((q) => q[2]));
    acts[act][3] = +((reach * 2 * fps) / many).toFixed(2);
    console.log(
      id,
      act,
      "paw",
      Math.min(...z.map((q) => q[1])).toFixed(3),
      "to",
      Math.max(...z.map((q) => q[1])).toFixed(3),
      "reach",
      reach.toFixed(2),
      "speed",
      acts[act][3],
    );
  }
  console.log(
    id,
    "bones",
    used.length,
    "neck",
    row(rows[0], neck, rest)
      .map((v) => v.toFixed(2))
      .join(),
    "rows",
    rows.length,
  );
  const P = new Float32Array(at),
    extra = (): Extra => ({
      COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(tone), true],
      JOINTS_0: ["VEC4", 4, Uint8Array, new Uint8Array(joint), false],
      WEIGHTS_0: ["VEC4", 4, Float32Array, new Float32Array(share), false],
    }),
    less = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(index),
      P,
      3,
      new Float32Array(tone.map((c) => c / 255)),
      4,
      [0.4, 0.4, 0.4, 0.4],
      null,
      FAR * 3,
      1,
      ["Permissive"],
    )[0];
  const levels: [string, Uint32Array][] = [
    ["near", new Uint32Array(index)],
    ["far", less],
  ];
  for (const [level, faces] of levels) {
    const path = `${to}/folk/dog-${id}-${level}.glb`,
      tris = await write(path, P, new Float32Array(up), extra(), faces);
    console.log(id, level, tris, "tris", (statSync(path).size / 1e3).toFixed(0), "KB");
  }
  writeFileSync(`${to}/folk/dog-${id}.pose`, new Uint16Array(rows.flat().map(half)));
  list.push({
    id,
    bones: used.length,
    rows: rows.length,
    acts,
    tall,
    neck: Object.fromEntries(
      Object.entries(acts).map(([a, [first]]) => [a, row(rows[first], neck, rest).map((v) => +v.toFixed(3))]),
    ),
  });
}
writeFileSync(`${to}/folk/dogs.json`, JSON.stringify(list));
