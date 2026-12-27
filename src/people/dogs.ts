import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, sunWay, uni } from "../core/core";
import { sendRows } from "../draw/rows";
import { BONE, LAID } from "./bones.glsl";
import { shadow } from "./shadow";

export type DogAct = "walk" | "run" | "stand" | "sniff" | "bite" | "jolt" | "fall";
export interface Move {
  act: DogAct;
  pace: number;
  phase: number;
  since?: number;
  back?: boolean;
  ill?: number;
}
type Still = "walk" | "run" | "stand" | "sniff";
interface Breed {
  id: string;
  bones: number;
  rows: number;
  acts: Record<DogAct, [first: number, count: number, fps: number, speed: number]>;
  tall: number;
  neck: Record<Still, [x: number, y: number, z: number]>;
}
const NEAR = 16,
  ROOM = 14;
const posed = `attribute vec4 act; attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform float uT; uniform vec3 uSun;
${BONE}
mat4 poseAt(float row) { return boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; }
mat4 posed() { float f = uT * act.z + act.w, i = floor(f); return poseAt(act.x + mod(i, act.y)) * (1.0 - f + i) + poseAt(act.x + mod(i + 1.0, act.y)) * (f - i); }`;
const furry = <M extends THREE.Material>(material: M, bones: THREE.Texture, flat: boolean): M => {
  material.customProgramCacheKey = () => `dog${flat}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: uni.uT, uBones: { value: bones }, uSun: { value: sunWay } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${posed}\nvarying vec4 vCoat; attribute vec4 coat;`)
      .replace("#include <beginnormal_vertex>", "mat4 pose = posed(); vec3 objectNormal = mat3(pose) * normal;")
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = (pose * vec4(position, 1.0)).xyz; vCoat = coat; float floorAt = instanceMatrix[3].y; ${flat ? `{ ${LAID} }` : ""}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vCoat;")
      .replace(
        "#include <color_fragment>",
        flat
          ? "ploughed = 1.0;"
          : "diffuseColor = vec4(mix(vColor.rgb, vCoat.rgb, vColor.a), 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.56, 0.44) * (0.25 + dot(diffuseColor.rgb, vec3(0.8))), vCoat.a * 0.75);\nploughed = 1.0;",
      );
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const read = async <T>(url: string, as: (r: Response) => Promise<T>): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return as(r);
};
export const dogs = async (scene: THREE.Scene) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    breeds = await read("/models/folk/dogs-2.json", (r) => r.json() as Promise<Breed[]>);
  const shape = async (id: string, level: string) => {
    const { scene: root } = await loader.loadAsync(`/models/folk/dog-2-${id}-${level}.glb`),
      out = new THREE.BufferGeometry();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g: THREE.BufferGeometry = o.geometry,
        count = g.getAttribute("position").count;
      for (const [name, was, size] of [
        ["position", "position", 3],
        ["normal", "normal", 3],
        ["color", "color", 4],
        ["joints", "skinIndex", 4],
        ["shares", "skinWeight", 4],
      ] as const) {
        const a = g.getAttribute(was),
          data = new Float32Array(count * size);
        for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
        out.setAttribute(name, new THREE.BufferAttribute(data, size));
      }
      out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
    });
    return out;
  };
  const looks = await Promise.all(
    breeds.map(async ({ id, bones, rows }) => {
      const [raw, near, far] = await Promise.all([
          read(`/models/folk/dog-2-${id}.pose`, (r) => r.arrayBuffer()),
          shape(id, "near"),
          shape(id, "far"),
        ]),
        poses = new THREE.DataTexture(new Uint16Array(raw), bones * 3, rows, THREE.RGBAFormat, THREE.HalfFloatType);
      poses.needsUpdate = true;
      const fur = furry(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), poses, false),
        dark = furry(shadow(), poses, true),
        many = (g: THREE.BufferGeometry, m: THREE.Material) => {
          const mesh = new THREE.InstancedMesh(g.clone(), m, ROOM);
          for (const [name, size] of [
            ["act", 4],
            ["coat", 4],
          ] as const)
            mesh.geometry.setAttribute(
              name,
              new THREE.InstancedBufferAttribute(new Float32Array(ROOM * size), size).setUsage(THREE.DynamicDrawUsage),
            );
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          Object.assign(mesh, { frustumCulled: false, receiveShadow: true, visible: false, count: 0 });
          scene.add(mesh);
          return mesh;
        };
      return { near: many(near, fur), far: many(far, fur), shade: many(far, dark) };
    }),
  );
  const all = looks.flatMap((l) => Object.values(l));
  return {
    breeds,
    begin: () => {
      for (const m of all) {
        m.count = 0;
        m.visible = false;
      }
    },
    put: (
      breed: number,
      at: THREE.Matrix4,
      { act, pace, phase, since, back = false, ill = 0 }: Move,
      { r, g, b }: THREE.Color,
    ) => {
      const e = at.elements,
        ex = e[12] - me.x,
        ey = -e[14] - me.y,
        far = Math.hypot(ex, ey),
        [first, count, fps, speed] = breeds[breed].acts[act],
        { near, far: away, shade } = looks[breed];
      const age = since === undefined ? 0 : (uni.uT.value - since) * fps,
        beat: [number, number, number, number] =
          since === undefined
            ? [first, count, speed ? fps * Math.min(2.8, pace / speed) : fps, phase * count]
            : age >= count - 1
              ? [first + (back ? 0 : count - 1), 1, 0, 0]
              : back
                ? [first, count, -fps, count - 1 + since * fps]
                : [first, count, fps, -since * fps];
      if (far > 6 && ex * Math.cos(me.look) + ey * Math.sin(me.look) < 0.25 * far) return;
      for (const m of [far + me.lift < NEAR ? near : away, far < 60 ? shade : null])
        if (m && m.count < ROOM) {
          const { act: now, coat } = m.geometry.attributes;
          m.setMatrixAt(m.count, at);
          now.setXYZW(m.count, ...beat);
          coat.setXYZW(m.count, r, g, b, ill);
          m.count += 1;
          m.visible = true;
          sendRows(m.instanceMatrix, m.count);
          sendRows(now as THREE.BufferAttribute, m.count);
          sendRows(coat as THREE.BufferAttribute, m.count);
        }
    },
  };
};
export type Dogs = Awaited<ReturnType<typeof dogs>>;
