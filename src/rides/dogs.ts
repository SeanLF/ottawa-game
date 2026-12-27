import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sunWay, uni } from "../core/core";
import { BONE, LAID } from "../people/bones.glsl";
import { shadow } from "../people/shadow";
import type { Act } from "../player/figure";
import type { Doing } from "./gangline.ts";

interface About {
  bones: number;
  frames: number;
  acts: Record<Doing, Act>;
}
const FADE = 0.28,
  posed = `attribute vec4 joints; attribute vec4 shares; attribute vec3 one; attribute vec3 two; attribute vec4 coat; uniform sampler2D uBones; uniform vec3 uSun;
${BONE}
mat4 poseAt(float row) { return boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; }
mat4 actAt(vec3 a) { float i = floor(a.z); return poseAt(a.x + mod(i, a.y)) * (1.0 - a.z + i) + poseAt(a.x + mod(i + 1.0, a.y)) * (a.z - i); }`;
const FUR = `float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 a = vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec3(1.0, 57.0, 113.0)), h = fract(sin(a) * 43758.5453), g = fract(sin(a + 113.0) * 43758.5453); return mix(mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y), mix(mix(g.x, g.y, f.x), mix(g.z, g.w, f.x), f.y), f.z); }
float strap(float d, float wide) { float e = fwidth(d) + 0.0006; return 1.0 - smoothstep(wide - e, wide + e, abs(d)); }`;
/** Fur with darker roots and paler tips, and over it the harness: a collar, a girth and a strap along each side to the root of the tail. */
const DRESSED = `diffuseColor = vec4(mix(vColor.rgb, vCoat, vColor.a), 1.0);
float hair = grain(vRest * vec3(150.0, 90.0, 34.0)) * 0.6 + grain(vRest * vec3(330.0, 210.0, 80.0)) * 0.4, soft = 1.0 - smoothstep(0.002, 0.012, fwidth(vRest.z) + fwidth(vRest.y));
diffuseColor.rgb *= mix(1.0, 0.72 + 0.5 * hair, soft * step(0.05, vColor.r + vColor.a));
float flank = step(-0.2, vRest.z) * step(vRest.z, 0.33), hung = max(max(strap(dot(vRest - vec3(0.0, 0.5, 0.335), vec3(0.0, 0.5, 0.866)), 0.013) * step(0.24, vRest.y) * step(vRest.z, 0.44) * step(0.2, vRest.z), strap(vRest.z - 0.175, 0.011) * step(0.3, vRest.y) * step(vRest.y, 0.62)), strap(vRest.y - 0.455 - 0.12 * max(0.0, vRest.z - 0.1), 0.011) * flank);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.055, 0.045) * (0.8 + 0.3 * grain(vRest * 420.0)), hung);
ploughed = 1.0;`;
const furry = <M extends THREE.Material>(material: M, bones: THREE.Texture, flat: boolean): M => {
  material.customProgramCacheKey = () => `sled dog ${flat}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBones: { value: bones }, uSun: { value: sunWay }, uNight: uni.uNight });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${posed}\nvarying vec3 vCoat; varying vec3 vRest;`)
      .replace(
        "#include <beginnormal_vertex>",
        "mat4 pose = actAt(one) * (1.0 - coat.a) + actAt(two) * coat.a; vec3 objectNormal = mat3(pose) * normal;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = (pose * vec4(position, 1.0)).xyz; vCoat = coat.rgb; vRest = position; float floorAt = instanceMatrix[3].y; ${flat ? `{ ${LAID} }` : ""}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vCoat; varying vec3 vRest;\n${flat ? "" : FUR}`)
      .replace("#include <color_fragment>", flat ? "ploughed = 1.0;" : DRESSED);
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const got = async <T>(url: string, as: (r: Response) => Promise<T>): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return as(r);
};
/** The packed numbers of a model as plain floats, so that the shader can name them. */
const loose = ({ scene }: { scene: THREE.Group }): THREE.BufferGeometry => {
  const mesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh,
    out = new THREE.BufferGeometry(),
    from = mesh.geometry;
  mesh.updateWorldMatrix(true, false);
  for (const [name, was, size] of [
    ["position", "position", 3],
    ["normal", "normal", 3],
    ["color", "color", 4],
    ["joints", "skinIndex", 4],
    ["shares", "skinWeight", 4],
  ] as const) {
    const a = from.getAttribute(was),
      data = new Float32Array(a.count * size);
    for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.getAttribute("position").applyMatrix4(mesh.matrixWorld);
  return out.setIndex(from.index);
};
/** Sled dogs, all drawn at once: Quaternius' husky (CC0) with a smooth winter coat. */
export const sledDogs = async (coats: readonly number[]) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    many = coats.length,
    [about, raw, near, far] = await Promise.all([
      got("/models/folk/sled-dog.json", (r) => r.json() as Promise<About>),
      got("/models/folk/sled-dog.bones", (r) => r.arrayBuffer()),
      ...["near", "far"].map((level) => loader.loadAsync(`/models/folk/sled-dog-${level}.glb`).then(loose)),
    ]);
  const bones = new THREE.DataTexture(
      new Uint16Array(raw),
      about.bones * 3,
      about.frames,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    ),
    one = new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3),
    two = one.clone(),
    coat = new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4),
    whole = new THREE.Group();
  bones.needsUpdate = true;
  const drawn = (
      [
        [near, furry(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), bones, false)],
        [far, furry(shadow(), bones, true)],
      ] as const
    ).map(([g, m]) => {
      const mesh = new THREE.InstancedMesh(g, m, many);
      for (const [name, a] of [
        ["one", one],
        ["two", two],
        ["coat", coat],
      ] as const)
        g.setAttribute(name, a.setUsage(THREE.DynamicDrawUsage));
      Object.assign(mesh, { frustumCulled: false, receiveShadow: true });
      whole.add(mesh);
      return mesh;
    }),
    tone = new THREE.Color(),
    was = coats.map((c, k) => {
      tone.set(c);
      coat.setXYZW(k, tone.r, tone.g, tone.b, 0);
      return { now: "stand" as Doing, old: "stand" as Doing, mix: 0, at: k * 7.3, oldAt: 0 };
    }),
    m = new THREE.Matrix4(),
    up = new THREE.Vector3(0, 1, 0),
    turn = new THREE.Quaternion(),
    tip = new THREE.Quaternion(),
    side = new THREE.Vector3(1, 0, 0),
    at = new THREE.Vector3(),
    size = new THREE.Vector3();
  return {
    whole,
    /** Places one dog and moves its legs on: `slope` is how steep it climbs, `big` its size. */
    put: (
      dog: number,
      x: number,
      y: number,
      z: number,
      face: number,
      slope: number,
      big: number,
      act: Doing,
      speed: number,
      dt: number,
    ): void => {
      const own = was[dog],
        fps = (a: Doing) => {
          const [, count, usual, stride] = about.acts[a];
          return stride
            ? Math.min(
                usual * 1.5,
                Math.max(usual * 0.5, (count * speed) / (stride * (a === "run" ? 1.35 : 1.25) * big)),
              )
            : usual;
        };
      if (act !== own.now) {
        Object.assign(own, {
          old: own.now,
          oldAt: own.at,
          now: act,
          at: act === "run" || act === "walk" ? dog * 3.7 : 0,
          mix: 1,
        });
      }
      own.at += fps(own.now) * dt;
      own.oldAt += fps(own.old) * dt;
      own.mix = Math.max(0, own.mix - dt / (own.now === "lie" || own.old === "lie" ? FADE * 3 : FADE));
      const a = about.acts[own.now],
        b = about.acts[own.old];
      one.setXYZ(dog, a[0], a[1], own.at % a[1]);
      two.setXYZ(dog, b[0], b[1], own.oldAt % b[1]);
      coat.setW(dog, own.mix * own.mix * (3 - 2 * own.mix));
      m.compose(
        at.set(x, z, -y),
        turn.setFromAxisAngle(up, face + Math.PI / 2).multiply(tip.setFromAxisAngle(side, -Math.atan(slope))),
        size.setScalar(big),
      );
      for (const mesh of drawn) mesh.setMatrixAt(dog, m);
    },
    done: (): void => {
      one.needsUpdate = two.needsUpdate = coat.needsUpdate = true;
      for (const mesh of drawn) mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
