import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  attribute,
  batchColor,
  faceDirection,
  float,
  normalGeometry,
  positionGeometry,
  step,
  texture,
  uniformArray,
  uv,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { bonesIn } from "../../base/drawing/shader-nodes/bone-texture-skinning.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import { backOf, CUT, MOST as FULL, MORE, type Near, nigh, picked } from "./aboard.ts";
import { sheet } from "./closet.ts";
import { fitted, flat } from "./cloth.ts";
import { clothAt } from "./cloth-pattern.ts";
import { ABOARD, chillOf, coated, rowOf, type Wear, wearOf } from "./clothes.ts";
import { wears } from "./clothing-masks.ts";
import { footwells } from "./footwell.ts";
import { type Company, company } from "./instanced-people.ts";
import { seatedPose } from "./person-pose.ts";
import { dull } from "./person-surface.ts";
import { phones } from "./phones.ts";
import { chosen, headed, type Place } from "./sitting.ts";
import { PIECE } from "./tailor.ts";

interface Baked {
  people: string[];
  bones: number;
  poses: Record<Place, [first: number, many: number]>;
  rows: number[];
  skulls: [number, number, number][];
  cuts: number[];
  grid: [number, number];
  shapes: [first: number, count: number][];
}
export interface Passengers {
  name: (pose: Place, seed: number) => string;
  begin: () => void;
  put: (place: THREE.Matrix4, pose: Place, seed: number, mine: boolean, feet?: number) => void;
  end: () => void;
}
const MOST = 420,
  JACKET = 0x1d2738,
  PHONE = 64;
const inside = ({ grid, skulls, cuts }: Baked, map: THREE.Texture, poses: THREE.Texture): Surface => {
  const atlas = texture(map),
    table = bonesIn(poses),
    heads = uniformArray<"vec3">(
      skulls.map((p) => new THREE.Vector3(...p)),
      "vec3",
    ),
    tailoring = uniformArray<"float">(cuts, "float"),
    tile = attribute<"float">("tile", "float"),
    index = tile.add(0.5).toInt(),
    skull = heads.element(index),
    cut = tailoring.element(index);
  const surface = new Surface(
    "passengers",
    () => {
      const state = batchColor,
        leather = state.w.div(128).floor(),
        packed = vec3(leather.div(256).floor(), leather.mod(256).div(16).floor(), leather.mod(16))
          .mul(17)
          .dot(vec3(65536, 256, 1)),
        fit = fitted(vec4(state.yz, packed, state.w.mod(64)), skull, cut, false),
        original = uv(),
        offset = vec2(tile.add(0.5).mod(grid[0]).sub(0.5), tile.add(0.5).div(grid[0]).floor()),
        at = flat(offset)
          .add(original.clamp(0.004, 0.996))
          .div(vec2(...grid)),
        sample = atlas.sample(at),
        garb = fit.bits.x,
        phone = garb.greaterThan(PIECE.phone - 0.5).and(garb.lessThan(PIECE.screen + 0.5)),
        hidden = phone
          .and(flat(wears(state.w, PHONE).select(float(1), float(0))).lessThan(0.5))
          .or(fit.bits.w.div(2).floor().mod(2).greaterThan(0.5)),
        cloth = garb.greaterThan(0.5),
        way = varyingProperty("vec3", "passengerWay"),
        print = cloth.select(
          phone.select(vec3(0.01), clothAt(garb, fit.dye.rgb, fit.accent, fit.dye.w, original)),
          sample.rgb,
        ),
        screen = vec3(0.3, 0.42, 0.55).mul(step(0.3, original.y.mul(5).fract()).mul(0.5).add(0.5));
      return {
        look: "cloth",
        unlit: true,
        pixel: garb
          .greaterThan(PIECE.screen - 0.5)
          .and(phone)
          .select(screen, print.mul(dull(way.normalize().mul(faceDirection)))),
        hole: hidden.select(float(0), cloth.select(float(1), sample.a)),
        shape: () => {
          const pose = seatedPose(table, state.x.floor(), {
            p: fit.fit(positionGeometry),
            n: normalGeometry,
            phase: state.x.fract().mul(6.283),
            time: now.time,
          });
          way.assign(pose.up);
          return pose;
        },
      };
    },
    THREE.DoubleSide,
  );
  surface.alphaTest = 0.45;
  return surface;
};
interface Rider extends Near {
  offset: number;
  place: THREE.Matrix4;
  who: number;
  pose: Place;
  k: number;
  phase: number;
  wear: Wear;
}
export const passengers = async (scene: THREE.Scene, cars = false): Promise<Passengers> => {
  const file = (kind: string) => `/models/folk/seated.${kind}`,
    [baked, raw, map, { scene: root }] = await Promise.all([
      fetch(file("json")).then((r) => r.json() as Promise<Baked>),
      fetch(file("pose")).then((r) => r.arrayBuffer()),
      sheet("seated"),
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file("glb")),
    ]);
  const fitted = cars ? footwells(raw, baked) : null,
    table = fitted?.table ?? new Uint16Array(raw),
    poses = new THREE.DataTexture(
      table,
      baked.bones * 3,
      table.byteLength / baked.bones / 24,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    ),
    whole = new THREE.BufferGeometry();
  poses.needsUpdate = true;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = o.geometry,
      count = g.getAttribute("position").count;
    for (const [name, from, size] of [
      ["position", "position", 3],
      ["normal", "normal", 3],
      ["uv", "uv", 2],
      ["joints", "skinIndex", 4],
      ["shares", "skinWeight", 4],
      ["garb", "_garb", 1],
      ["puff", "_puff", 1],
      ["tile", "_tile", 1],
    ] as const) {
      const a = g.getAttribute(from),
        data = new Float32Array(count * size);
      for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
      whole.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    whole.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
  });
  const index = whole.getIndex()?.array ?? [],
    crowd = new THREE.BatchedMesh(MOST, whole.getAttribute("position").count, index.length, inside(baked, map, poses));
  const shapes = baked.shapes.map(([first, count]) => {
    const own = [...new Set(Array.from(index.slice(first, first + count)))],
      place = new Map(own.map((k, q) => [k, q])),
      g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(whole.attributes)) {
      const data = new Float32Array(own.length * a.itemSize);
      own.forEach((k, q) => {
        for (let r = 0; r < a.itemSize; r += 1) data[q * a.itemSize + r] = a.getComponent(k, r);
      });
      g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
    }
    return crowd.addGeometry(g.setIndex(Array.from(index.slice(first, first + count), (k) => place.get(k) ?? 0)));
  });
  Object.assign(crowd, { frustumCulled: false, perObjectFrustumCulled: false, sortObjects: false, visible: false });
  const own = new THREE.Vector4();
  for (let k = 0; k < MOST; k += 1) {
    crowd.addInstance(shapes[0]);
    crowd.setVisibleAt(k, false);
    crowd.setColorAt(k, own);
  }
  scene.add(crowd);
  const rows = baked.people.map(rowOf),
    worn = new Map<string, Wear>();
  let used = 0,
    before = 0,
    cold = 0,
    asked = "",
    folk: { crowd: Company; kinds: number[]; first: number[]; held: ReturnType<typeof phones> } | null = null;
  const pool: Rider[] = [],
    near: Rider[] = [],
    act = [0, 1, 0, 0],
    sway = new THREE.Matrix4(),
    seat = new THREE.Matrix4();
  let full = new Set<number>(),
    next = new Set<number>(),
    open = false;
  company(scene)
    .then(async (crowd) => {
      const kinds = baked.people.map((id) => crowd.all.findIndex((k) => k.id === id)),
        first = await Promise.all(kinds.map((kind) => crowd.adds(cars ? "car-seated" : "seated", kind, table.buffer)));
      folk = { crowd, kinds, first, held: phones(scene, FULL + MORE) };
    })
    .catch((e: unknown) => {
      console.warn("passengers stay coarse", String(e));
    });
  const row = ({ who, pose, k, offset }: Rider): number => offset + baked.rows[who] + baked.poses[pose][0] + k;
  const plain = (r: Rider): void => {
    const e = r.place.elements,
      ex = e[12] - me.x,
      ey = -e[14] - me.y;
    if (used >= MOST || (r.far > 6 && ex * Math.cos(me.look) + ey * Math.sin(me.look) < 0.25 * Math.hypot(ex, ey)))
      return;
    const [coat, accent, leather, pieces] = r.wear,
      less = [16, 8, 0].reduce((a, by) => a * 16 + (((leather >> by) & 255) >> 4), 0);
    crowd.setMatrixAt(used, r.place);
    crowd.setGeometryIdAt(used, shapes[r.who * 4 + (coated(rows[r.who], cold) ? 2 : 0) + (r.far < CUT ? 0 : 1)]);
    crowd.setColorAt(
      used,
      own.set(row(r) + r.phase, coat, accent, less * 128 + (r.pose === "phone" ? PHONE : 0) + pieces),
    );
    used += 1;
  };
  const real = (r: Rider, fine: boolean, { crowd: people, kinds, first, held }: NonNullable<typeof folk>): void => {
    const t = uni.uT.value,
      still = r.pose === "drive" ? 0 : 1,
      e = r.place.elements,
      [coat, accent, leather, pieces] = r.wear;
    act[0] = first[r.who] + row(r);
    sway.elements[4] = 0.007 * still * Math.sin(t * 1.1 + r.phase * 6.283);
    sway.elements[6] = 0.005 * still * Math.sin(t * 1.7 + r.phase * 6.283);
    people.set(
      kinds[r.who],
      e[12],
      -e[14],
      seat.multiplyMatrices(r.place, sway),
      act,
      r.seed & 4095,
      false,
      0.1 * still * Math.sin(t * 0.31 + r.phase * 17),
      0,
      [coat, accent, leather, pieces + ABOARD],
      false,
      false,
      headed(r.pose, r.k),
      !fine,
    );
    if (r.pose === "phone") held.put(seat, r.k);
  };
  return {
    name: (pose, seed) => baked.people[chosen(pose, seed, baked.people.length).who],
    begin: () => {
      const { month } = world.get(),
        { snow } = skies(),
        now = `${month},${snow > 0.3}`;
      if (now !== asked) {
        asked = now;
        cold = chillOf(month, snow);
        worn.clear();
      }
      used = near.length = 0;
      open = true;
    },
    put: (place, pose, seed, mine, feet = 0) => {
      const e = place.elements,
        { who, pose: k, phase } = chosen(pose, seed, baked.people.length),
        key = `${who},${seed}`;
      let wear = worn.get(key);
      if (!wear) {
        const [coat, ...rest] = wearOf(rows[who], cold, who * 4096 + (seed & 4095));
        worn.set(key, (wear = pose === "drive" ? [JACKET, rest[0], rest[1], rest[2] & ~15] : [coat, ...rest]));
      }
      const r = (pool[near.length] ??= {
        place: new THREE.Matrix4(),
        offset: 0,
        who,
        pose,
        k,
        phase,
        wear,
        seed,
        far: 0,
        mine,
        drives: false,
      });
      Object.assign(r, {
        offset: fitted?.offset(feet) ?? 0,
        who,
        pose,
        k,
        phase,
        wear,
        seed,
        far: Math.hypot(e[12] - me.x, e[14] + me.y) + me.lift * 0.6,
        mine,
        drives: pose === "drive",
      }).place.copy(place);
      const back = backOf(pose);
      if (back) for (let q = 0; q < 3; q += 1) r.place.elements[12 + q] -= e[8 + q] * back;
      if (folk?.crowd.there(folk.kinds[who]) && nigh(r, full)) near.push(r);
      else plain(r);
    },
    end: () => {
      if (folk && open) {
        folk.held.begin();
        next.clear();
        if (near.length) {
          folk.crowd.begin();
          const count = picked(near, full);
          near.forEach((r, n) => {
            if (!folk || n >= count + MORE) {
              plain(r);
              return;
            }
            if (n < count) next.add(r.seed);
            real(r, n < count, folk);
          });
          near.length = 0;
        }
        folk.held.end();
        [full, next] = [next, full];
      }
      open = false;
      for (let k = 0; k < Math.max(used, before); k += 1) if (k < used !== k < before) crowd.setVisibleAt(k, k < used);
      before = used;
      crowd.visible = used > 0;
      if (worn.size > 4096) worn.clear();
    },
  };
};
