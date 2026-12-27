import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, sunWay, uni } from "../core/core";
import { sendRows } from "../draw/rows";
import { LAID } from "./bones.glsl";
import { shadow } from "./shadow";

const PROPS = [
  "umbrella",
  "bag",
  "pram",
  "leash",
  "pack",
  "cup",
  "phone",
  "cane",
  "walker",
  "headphones",
  "mic",
  "bedroll",
  "cart",
  "cigarette",
] as const;
export type Prop = (typeof PROPS)[number];
interface Packs {
  bone: number;
  people: Record<string, [bare: number[], coat: number[]]>;
}
const NEAR = 20,
  ROOM = 40,
  PACKED = 130,
  AXLES = ["vec2(0.15, 0.3)", "vec2(0.11, 0.98)"];
const uPacks = { value: new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType) };
/** A backpack is bent around the body it hangs on. Its row in the table holds the middle of the back (height and depth), how far beside it the straps lie, the size of the bag, how far the back and the side reach, and then the reach of the body in ten steps from the chest over the shoulder to the back. */
const HUNG = `uniform sampler2D uPacks;
float packAt(int k) { vec4 four = texelFetch(uPacks, ivec2(k / 4, int(own.w + 0.5)), 0); return four[k % 4]; }
void hung(inout vec3 p, inout vec3 n) {
  float high = packAt(0), deep = packAt(1), size = packAt(3), back = packAt(4);
  if (_part < 3.5) { p = vec3(0.0, high + 0.17 * size, deep - back + 0.004) + p * size; return; }
  float side = _part < 4.5 ? 1.0 : -1.0, t = p.y; vec3 up, across;
  if (t < 1.0) {
    float a = radians(mix(170.0, -30.0, t)), f = clamp(1.0 - t, 0.0, 1.0) * 9.0; int k = min(int(f), 8);
    up = vec3(0.0, sin(a), cos(a)); across = vec3(1.0, 0.0, 0.0); p = vec3(packAt(2), high, deep) + up * (mix(packAt(6 + k), packAt(7 + k), f - float(k)) + p.z) + across * p.x;
  } else {
    float wide = packAt(5), front = packAt(6) * 0.866, from = asin(min(0.95, packAt(2) / wide)), a = mix(from, 3.1416 - from, t - 1.0), reach = cos(a) > 0.0 ? front / cos(from) : back / cos(from);
    up = normalize(vec3(sin(a) / wide, 0.0, cos(a) / reach)); across = vec3(0.0, 1.0, 0.0); p = vec3(wide * sin(a), mix(high - packAt(6) * 0.5, high - 0.2 * size, t - 1.0) + p.x, deep + reach * cos(a)) + up * p.z;
  }
  n = across * n.x + up * n.z; p.x *= side; n.x *= side;
}`;
const paint = <M extends THREE.Material>(material: M, flat: boolean): M => {
  material.customProgramCacheKey = () => `prop${flat}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSun: { value: sunWay }, uPacks });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute float _part; attribute vec4 own; uniform vec3 uSun; varying vec3 vPaint;\n${HUNG}`,
      )
      .replace(
        "void main() {",
        "void main() {\nvec3 lies = position, faces = normal; if (_part > 2.5) hung(lies, faces);",
      )
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = faces;")
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = lies; vPaint = own.rgb; if (_part > 0.5 && _part < 2.5) { vec2 axle = _part < 1.5 ? ${AXLES[0]} : ${AXLES[1]}; float grip = own.w / (_part < 1.5 ? 0.15 : 0.11), c = cos(grip), s = sin(grip); vec2 v = position.yz - axle; transformed.yz = axle + vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
${flat ? `float floorAt = own.x; ${LAID}` : ""}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPaint;")
      .replace(
        "#include <color_fragment>",
        flat
          ? "ploughed = 1.0;"
          : "diffuseColor = vec4(vColor.rgb * (abs(vColor.a - 0.502) < 0.03 ? vPaint : vec3(1.0)), 1.0);\nploughed = 1.0;",
      );
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const made = async (scene: THREE.Scene) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = async (id: Prop, level: string) => {
    const { scene: root } = await loader.loadAsync(`/models/folk/prop-${id}-${level}.glb`),
      out = new THREE.BufferGeometry();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g: THREE.BufferGeometry = o.geometry,
        count = g.getAttribute("position").count;
      for (const [name, size] of [
        ["position", 3],
        ["normal", 3],
        ["color", 4],
        ["_part", 1],
      ] as const) {
        const a = g.getAttribute(name),
          data = new Float32Array(count * size);
        for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
        out.setAttribute(name, new THREE.BufferAttribute(data, size));
      }
      out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
    });
    return out;
  };
  const cloth = paint(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }),
      false,
    ),
    dark = paint(shadow(), true);
  const many = (g: THREE.BufferGeometry, m: THREE.Material, room: number) => {
    const mesh = new THREE.InstancedMesh(g.clone(), m, room);
    mesh.geometry.setAttribute(
      "own",
      new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage),
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(mesh, { frustumCulled: false, receiveShadow: true, visible: false, count: 0 });
    scene.add(mesh);
    return mesh;
  };
  const kinds = Object.fromEntries(
    await Promise.all(
      PROPS.map(async (id) => {
        const [near, far] = await Promise.all([load(id, "near"), load(id, "far")]);
        const room = id === "pack" ? PACKED : ROOM;
        return [id, { near: many(near, cloth, ROOM), far: many(far, cloth, room), shade: many(far, dark, room) }];
      }),
    ),
  ) as Record<Prop, Record<"near" | "far" | "shade", THREE.InstancedMesh>>;
  const { bone, people } = await fetch("/models/folk/packs-1.json").then((r) => {
      if (!r.ok) throw new Error(`the packs ${r.status}`);
      return r.json() as Promise<Packs>;
    }),
    who = Object.keys(people);
  uPacks.value = new THREE.DataTexture(
    new Float32Array(Object.values(people).flat(2)),
    4,
    who.length * 2,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  uPacks.value.needsUpdate = true;
  let drawn = -1;
  const all = Object.values(kinds).flatMap((k) => Object.values(k)),
    add = (mesh: THREE.InstancedMesh, at: THREE.Matrix4, a: number, b: number, c: number, d: number) => {
      if (mesh.count >= mesh.instanceMatrix.count) return;
      const { own } = mesh.geometry.attributes;
      mesh.setMatrixAt(mesh.count, at);
      own.setXYZW(mesh.count, a, b, c, d);
      mesh.count += 1;
      mesh.visible = true;
      sendRows(own as THREE.BufferAttribute, mesh.count);
      sendRows(mesh.instanceMatrix, mesh.count);
    };
  return {
    /** The bone a backpack hangs on, and the row of a body in the table: with a coat it is wider. */
    bone,
    rowOf: (id: string, coat: boolean): number => {
      const k = who.indexOf(id);
      return k < 0 ? -1 : k * 2 + (coat ? 1 : 0);
    },
    begin: () => {
      if (drawn === uni.uT.value) return;
      drawn = uni.uT.value;
      for (const m of all) {
        m.count = 0;
        m.visible = false;
      }
    },
    put: (kind: Prop, at: THREE.Matrix4, floor: number, { r, g, b }: THREE.Color, rolled = 0) => {
      const e = at.elements,
        ex = e[12] - me.x,
        ey = -e[14] - me.y,
        far = Math.hypot(ex, ey),
        { near, far: away, shade } = kinds[kind];
      if (far > 6 && ex * Math.cos(me.look) + ey * Math.sin(me.look) < 0.25 * far) return;
      add(far + me.lift < NEAR ? near : away, at, r, g, b, rolled);
      if (far < 70) add(shade, at, floor, 0, 0, rolled);
    },
  };
};
export type Props = Awaited<ReturnType<typeof made>>;
const known = new WeakMap<THREE.Scene, Promise<Props>>();
export const props = (scene: THREE.Scene): Promise<Props> => {
  const own = known.get(scene) ?? made(scene);
  known.set(scene, own);
  return own;
};
