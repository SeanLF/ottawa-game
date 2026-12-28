import { sineNode } from "../core/chance.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  fwidth,
  ivec2,
  max,
  mix,
  normalGeometry,
  positionGeometry,
  referenceAttribute,
  smoothstep,
  step,
  uniform,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sunWay } from "../core/core";
import { type Bones, bonesIn } from "../draw/blocks/pose.ts";
import type { Placed, Parts } from "../draw/blocks/surface.ts";
import { Surface } from "../draw/blocks/surface.ts";
import type { Act } from "../player/figure";
import type { Doing } from "./gangline.ts";

interface About {
  bones: number;
  frames: number;
  acts: Record<Doing, Act>;
}
type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const FADE = 0.28,
  sun = uniform(new THREE.Vector3().copy(sunWay));
const boned = (bones: Bones, bone: F, line: F, v: V4): V3 => {
  const o = ivec2(bone.add(0.5).floor().toInt().mul(3), line.add(0.5).floor().toInt()),
    at = (k: number) => bones(o.add(ivec2(k, 0)) as unknown as Node<"ivec2">).dot(v);
  return vec3(at(0), at(1), at(2)) as unknown as V3;
};
const posedBy = (bones: Bones, line: F, v: V4): V3 => {
  const joints = attribute<"vec4">("joints", "vec4") as V4,
    shares = attribute<"vec4">("shares", "vec4") as V4;
  return boned(bones, joints.x, line, v)
    .mul(shares.x)
    .add(boned(bones, joints.y, line, v).mul(shares.y))
    .add(boned(bones, joints.z, line, v).mul(shares.z)) as unknown as V3;
};
const hash = (s: F, offset: number): F => sineNode(s.add(offset));
const grain = (p: V3): F => {
  const i = p.floor() as unknown as V3,
    f0 = p.fract() as unknown as V3,
    f = f0.mul(f0).mul(f0.mul(-2).add(3)) as unknown as V3,
    s = i.dot(vec3(1, 57, 113)) as F,
    low = mix(mix(hash(s, 0), hash(s, 1), f.x), mix(hash(s, 57), hash(s, 58), f.x), f.y) as F,
    high = mix(mix(hash(s, 113), hash(s, 114), f.x), mix(hash(s, 170), hash(s, 171), f.x), f.y) as F;
  return mix(low, high, f.z) as F;
};
const strap = (d: F, wide: number): F => {
  const e = fwidth(d).add(0.0006),
    w = float(wide);
  return float(1).sub(smoothstep(w.sub(e), w.add(e), d.abs())) as F;
};
const formed = (bones: THREE.Texture, flat: boolean) => {
  const sampled = bonesIn(bones);
  return (): Placed => {
    const one = attribute<"vec3">("one", "vec3") as V3,
      two = attribute<"vec3">("two", "vec3") as V3,
      coat = attribute<"vec4">("coat", "vec4") as V4,
      pose = (which: V3, v: V4): V3 => {
        const i = which.z.floor() as F,
          part = which.z.sub(i) as F,
          first = which.x.add(i.mod(which.y)) as F,
          next = which.x.add(i.add(1).mod(which.y)) as F;
        return mix(posedBy(sampled, first, v), posedBy(sampled, next, v), part) as V3;
      },
      pos = vec4(positionGeometry, 1) as unknown as V4,
      nor = vec4(normalGeometry, 0) as unknown as V4,
      at = mix(pose(one, pos), pose(two, pos), coat.a) as unknown as V3,
      up = mix(pose(one, nor), pose(two, nor), coat.a) as unknown as V3;
    if (!flat) return { at, up };
    const im = referenceAttribute("instanceMatrix", "mat4") as unknown as {
        mul: (v: V4) => V4;
        inverse: () => { mul: (v: V4) => V4 };
      },
      there = im.mul(vec4(at, 1) as unknown as V4) as V4,
      floorAt = (im.mul(vec4(0, 0, 0, 1) as unknown as V4) as V4).y,
      lift = max(float(0), there.y.sub(floorAt)) as F,
      ground = vec4(
        there.x.sub(sun.x.div(sun.y).mul(lift)),
        floorAt.add(0.035),
        there.z.sub(sun.z.div(sun.y).mul(lift)),
        1,
      ) as unknown as V4;
    return { at: im.inverse().mul(ground).xyz as unknown as V3, up };
  };
};
const dressed = (): V3 => {
  const ink = varying(attribute<"vec4">("color", "vec4")) as unknown as V4,
    coat = varying(attribute<"vec4">("coat", "vec4")) as unknown as V4,
    rest = varying(positionGeometry) as unknown as V3,
    own = mix(ink.rgb, coat.rgb, ink.a) as unknown as V3,
    hair = grain(rest.mul(vec3(150, 90, 34)))
      .mul(0.6)
      .add(grain(rest.mul(vec3(330, 210, 80))).mul(0.4)),
    soft = float(1).sub(smoothstep(0.002, 0.012, fwidth(rest.z).add(fwidth(rest.y)))) as unknown as F,
    coat1 = own.mul(mix(float(1), hair.mul(0.5).add(0.72), soft.mul(step(0.05, ink.r.add(ink.a))))) as unknown as V3,
    flank = step(-0.2, rest.z).mul(step(rest.z, 0.33)) as F,
    along = rest.sub(vec3(0, 0.5, 0.335)).dot(vec3(0, 0.5, 0.866)) as F;
  const first = strap(along, 0.013).mul(step(0.24, rest.y)).mul(step(rest.z, 0.44)).mul(step(0.2, rest.z)),
    second = strap(rest.z.sub(0.175), 0.011).mul(step(0.3, rest.y)).mul(step(rest.y, 0.62)),
    third = strap(rest.y.sub(0.455).sub(max(float(0), rest.z.sub(0.1)).mul(0.12)), 0.011).mul(flank),
    mark = max(max(first, second), third);
  return mix(coat1, vec3(0.5, 0.055, 0.045).mul(grain(rest.mul(420)).mul(0.3).add(0.8)), mark) as unknown as V3;
};
const furry = (bones: THREE.Texture, flat: boolean): Surface =>
  new Surface(
    flat ? "sled dog shadow" : "sled dog",
    (): Parts =>
      flat
        ? {
            look: "fur",
            unlit: true,
            pixel: vec3(0.004, 0.009, 0.016) as unknown as V3,
            shape: formed(bones, true),
          }
        : {
            look: "fur",
            pixel: dressed(),
            rough: float(0.92),
            shape: formed(bones, false),
          },
  );
const got = async <T>(url: string, as: (r: Response) => Promise<T>): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return as(r);
};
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
  const nearSkin = furry(bones, false),
    farSkin = Object.assign(furry(bones, true), {
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    }),
    drawn = (
      [
        [near, nearSkin],
        [far, farSkin],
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
