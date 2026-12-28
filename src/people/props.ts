import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  asin,
  attribute,
  clamp,
  cos,
  float,
  ivec2,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  normalGeometry,
  referenceAttribute,
  sin,
  step,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, sunWay, uni } from "../core/core";
import { sendRows } from "../draw/rows";
import { Surface } from "../draw/blocks/surface.ts";
import FILES from "./prop-files.json" with { type: "json" };
import { brolly } from "./brolly-skin.ts";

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
  PACKED = 130;
const uPacks = { value: new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType) };
type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const sun = uniform(new THREE.Vector3().copy(sunWay));
const hung = (part: F, own: V4, packs: THREE.Texture, p: V3, n: V3): { at: V3; up: V3 } => {
  const packAt = (k: F): F => {
    const four = textureLoad(packs, ivec2(k.div(4).floor().toInt(), own.w.add(0.5).floor().toInt())) as unknown as V4,
      idx = k.mod(4),
      lo = mix(four.x, four.y, step(1, idx)),
      hi = mix(four.z, four.w, step(3, idx));
    return mix(lo, hi, step(2, idx)) as unknown as F;
  };
  const high = packAt(float(0)),
    deep = packAt(float(1)),
    size = packAt(float(3)),
    back = packAt(float(4)),
    body = vec3(packAt(float(2)), high.add(size.mul(0.17)), deep.sub(back).add(0.004)).add(p.mul(size)),
    side = part.lessThan(4.5).select(float(1), float(-1)),
    t = p.y,
    aLow = mix(float(170), float(-30), t).mul(Math.PI / 180),
    f = clamp(float(1).sub(t), 0, 1).mul(9),
    k = f.floor().min(8),
    frac = f.sub(k),
    upLow = vec3(0, sin(aLow), cos(aLow)),
    acrossLow = vec3(1, 0, 0),
    pLow = vec3(packAt(float(2)), high, deep)
      .add(upLow.mul(mix(packAt(float(6).add(k)), packAt(float(7).add(k)), frac).add(p.z)))
      .add(acrossLow.mul(p.x)),
    wide = packAt(float(5)),
    front = packAt(float(6)).mul(0.866),
    from = asin(min(float(0.95), packAt(float(2)).div(wide))),
    aHigh = mix(from, float(3.1416).sub(from), t.sub(1)),
    cosA = cos(aHigh),
    cosFrom = cos(from),
    reach = cosA.greaterThan(0).select(front.div(cosFrom), back.div(cosFrom)),
    upHigh = normalize(vec3(sin(aHigh).div(wide), 0, cosA.div(reach))),
    acrossHigh = vec3(0, 1, 0),
    pHigh = vec3(
      wide.mul(sin(aHigh)),
      mix(high.sub(packAt(float(6)).mul(0.5)), high.sub(size.mul(0.2)), t.sub(1)).add(p.x),
      deep.add(reach.mul(cosA)),
    ).add(upHigh.mul(p.z)),
    maskLow = step(t, 1),
    at = part.lessThan(3.5).select(body, mix(pHigh, pLow, maskLow)),
    up = part.lessThan(3.5).select(
      n,
      mix(upHigh, upLow, maskLow)
        .mul(n.z)
        .add(mix(acrossHigh, acrossLow, maskLow).mul(n.x)),
    );
  return { at: vec3(at.x.mul(side), at.y, at.z), up: vec3(up.x.mul(side), up.y, up.z) };
};
const propTone = (): V3 => {
  const ink = attribute<"vec4">("color", "vec4"),
    own = attribute<"vec4">("own", "vec4"),
    dyed = step(ink.a.sub(0.502).abs(), 0.03);
  return ink.rgb.mul(mix(vec3(1, 1, 1), own.rgb, dyed)) as unknown as V3;
};
const propShape = (flat: boolean, packs: THREE.Texture) => (): { at: V3; up: V3 } => {
  const part = attribute<"float">("_part", "float"),
    own = attribute<"vec4">("own", "vec4"),
    base = positionGeometry,
    normal = normalGeometry,
    bent = hung(part, own, packs, base, normal),
    q = part.greaterThan(2.5).select(bent.at, base),
    axle = mix(vec2(0.15, 0.3), vec2(0.11, 0.98), step(1.5, part)),
    grip = own.w.div(mix(float(0.15), float(0.11), step(1.5, part))),
    c = cos(grip),
    s = sin(grip),
    v = vec2(q.y, q.z).sub(axle),
    turned = vec2(axle.x.add(c.mul(v.x)).sub(s.mul(v.y)), axle.y.add(s.mul(v.x)).add(c.mul(v.y))),
    wheel = step(0.5, part).mul(step(part, 2.5)),
    pos = vec3(q.x, mix(q.y, turned.x, wheel), mix(q.z, turned.y, wheel)),
    up = part.greaterThan(2.5).select(bent.up, normal);
  if (!flat) return { at: pos, up };
  const im = referenceAttribute("instanceMatrix", "mat4") as unknown as {
      mul: (v: V4) => V4;
      inverse: () => { mul: (v: V4) => V4 };
    },
    there = im.mul(vec4(pos, 1)),
    lift = max(float(0), there.y.sub(own.x)),
    ground = vec4(
      there.x.sub(sun.x.div(sun.y).mul(lift)),
      own.x.add(0.035),
      there.z.sub(sun.z.div(sun.y).mul(lift)),
      1,
    );
  return { at: im.inverse().mul(ground).xyz as unknown as V3, up };
};
const made = async (scene: THREE.Scene) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = async (id: Prop, level: string) => {
    const { scene: root } = await loader.loadAsync(
        `/models/folk/prop-${(FILES as Partial<Record<Prop, string>>)[id] ?? id}-${level}.glb`,
      ),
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
  const cloth = new Surface(
      "props",
      () => ({ look: "prop", tone: propTone(), shape: propShape(false, uPacks.value) }),
      THREE.DoubleSide,
    ),
    wetted = brolly(propTone, propShape(false, uPacks.value)),
    dark = Object.assign(
      new Surface("props shadow", () => ({
        look: "prop",
        unlit: true,
        pixel: vec3(0.004, 0.009, 0.016) as unknown as V3,
        shape: propShape(true, uPacks.value),
      })),
      {
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      },
    );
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
        const skin = id === "umbrella" ? wetted : cloth;
        return [id, { near: many(near, skin, ROOM), far: many(far, skin, room), shade: many(far, dark, room) }];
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
