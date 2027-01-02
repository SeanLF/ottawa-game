import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  attribute,
  clamp,
  dFdx,
  dFdy,
  float,
  log2,
  mix,
  mx_noise_float,
  normalGeometry,
  normalWorldGeometry,
  positionGeometry,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { modelOf } from "../../../base/asset-loading/binary.ts";
import { packed } from "../../../base/asset-loading/ktx2-loader.ts";
import { family, identified, type MaterialLook, optionsOf } from "../../../base/contracts/material-looks.ts";
import { hash, hashNode, smooth } from "../../../base/core/hash-noise.ts";
import { CELL, HALF, uni } from "../../../base/core/runtime-globals.ts";
import { dreamAt } from "../../../base/drawing/shader-nodes/dream-height-shader.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { eachObject } from "../../../base/drawing/shader-nodes/per-object-uniform.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { plantCover, plantSnow, plantVisible } from "../../../base/drawing/shader-nodes/weather-shader.ts";
import { quality } from "../../../base/quality/settings.ts";
import { drawnAt, seat, steep } from "./ground-sampling.ts";
import { Bed, plain, ROW, year } from "./plant-beds.ts";
import { LOW, type Low } from "./tree-kinds.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

const CLOSE = [12, 13.5, 15],
  HALF_CARD = 0.74,
  SOD = optionsOf(family("low", "core"), "blade").height,
  FINE = optionsOf(family("low", "turf"), "blade").height,
  CLEAR = 0.85,
  ALONE = 60,
  STEP = 0.42,
  DAISY = LOW.indexOf("daisy"),
  TULIP = LOW.indexOf("tulip"),
  MAY = 0.6;
export interface Sod {
  lawn: Uint8Array;
  w: number;
  ground: Float32Array;
  n: number;
}
export interface Drift {
  sod: Sod;
  born: number;
  rows: Float32Array;
  count: number;
  x: number;
  y: number;
  z: number;
}

const choose = (x: number, y: number, shade: boolean, shore: number): Low => {
  const one = hash(x * 2.3, y * 1.9) - 0.5,
    bloom = smooth(x / 9 + 3, y / 9 + 60) + one * 0.16,
    green = smooth(x / 13, y / 13 + 40) + one * 0.2;
  if (shore < 5) return one < 0.28 ? "sedge" : "fern";
  if (shade) return green > 0.3 ? "fern" : bloom > 0.55 ? "pink" : "meadow";
  if (bloom > 0.66) return "daisy";
  if (bloom < 0.3) return "pink";
  return green > 0.68 ? "fern" : green < 0.4 ? "sedge" : "meadow";
};
export const roomAt = ({ lawn, w }: Sod, u: number, v: number) =>
  u < 0 || v < 0 || u >= CELL || v >= CELL ? 0 : lawn[Math.floor((v / CELL) * w) * w + Math.floor((u / CELL) * w)];
const groundAt = drawnAt;
export const unpack = (code: string, x0: number, y0: number, sod: Sod) => {
  const b = Uint8Array.from(atob(code), (c) => c.charCodeAt(0)),
    many = Math.floor(b.length / 3),
    out = new Float32Array(many * 4);
  for (let k = 0; k < many; k += 1) {
    const p = b[k * 3],
      q = b[k * 3 + 1],
      s = b[k * 3 + 2],
      u = (p + hash(p, q * 1.7)) / 2,
      v = (q + hash(q, p * 1.7)) / 2;
    out.set([x0 + u, y0 + v, groundAt(sod, u, v), s < ALONE ? -s / 32 : s / 128], k * 4);
  }
  return out;
};
export const drift = (
  S: Float32Array,
  T: Float32Array,
  born: number,
  x0: number,
  y0: number,
  z: number,
  edges: (x: number, y: number) => number[],
  sod: Sod,
): Drift => {
  const rows = new Float32Array((S.length / 4) * 3 * ROW),
    under = new Uint8Array(64 * 64);
  for (let k = 0; k < T.length; k += 6) {
    const r = Math.ceil(T[k + 4] * 0.45),
      a = Math.floor((T[k] - x0) / 2),
      b = Math.floor((T[k + 1] - y0) / 2);
    for (let j = Math.max(0, b - r); j <= Math.min(63, b + r); j += 1)
      for (let i = Math.max(0, a - r); i <= Math.min(63, a + r); i += 1)
        if (Math.hypot(i - a, j - b) <= r) under[j * 64 + i] = 1;
  }
  let used = 0;
  for (let k = 0; k < S.length / 4; k += 1) {
    const [x, y, , sized] = S.subarray(k * 4, k * 4 + 4),
      size = Math.abs(sized),
      cell =
        Math.max(0, Math.min(63, Math.floor((y - y0) / 2))) * 64 + Math.max(0, Math.min(63, Math.floor((x - x0) / 2))),
      kind = LOW.indexOf(choose(x, y, under[cell] === 1, edges(x - x0, y - y0)[1])),
      high = 0.62 + 0.42 * size;
    for (let q = 0; q < (sized < 0 ? 1 : 3); q += 1) {
      const turn = hash(x * 5.3, y * 3.1) * 6.283 + q * 2.4,
        off = q ? 0.55 + 0.5 * hash(x * 1.3 + q, y * 2.9) : 0,
        px = x + Math.cos(turn) * off,
        py = y + Math.sin(turn) * off,
        tall = high * (q ? 0.62 + 0.3 * hash(px, py) : 1);
      const wide = tall * (0.95 + 0.2 * hash(x, y * 3.7)),
        sit = seat(sod, px - x0, py - y0, wide * 0.4);
      if (roomAt(sod, px - x0, py - y0) < 16 * (CLEAR + 0.6 * wide) || steep(sit)) continue;
      rows.set(
        [
          px,
          py,
          sit.z - 0.3 * wide * Math.hypot(sit.gx, sit.gy),
          tall,
          wide,
          hash(px * 3.1, py * 2.3) * 6.283,
          kind,
          born,
        ],
        used * ROW,
      );
      used += 1;
    }
  }
  return { sod, born, rows: rows.slice(0, used * ROW), count: used, x: x0 + HALF, y: y0 + HALF, z };
};

const season = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
    const s = uni.uSeason.value;
    self.value.set(s.x, s.y, s.z, s.w);
  }),
  garden = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
    const s = uni.uGarden.value;
    self.value.set(s.x, s.y, s.z, s.w);
  }),
  eye = uniform(new THREE.Vector3()).onRenderUpdate((_, self) => self.value.copy(uni.uMe.value));
const noiseAt = (p: V2): F => mx_noise_float(p) as unknown as F;
const risen = (p: V2, born: F): F => {
  const t = clamp(now.time.sub(born).sub(p.distance(eye.xy).mul(0.0025)).sub(0.6).div(1.2), 0, 1) as F;
  return float(1).sub(float(1).sub(t).pow(3)) as F;
};
const dusted = (c: V3, open: F, at: V2): V3 => {
  const up = normalWorldGeometry.y as F,
    grain = noiseAt(at)
      .mul(0.6)
      .add(noiseAt(at.mul(2.7)).mul(0.4)),
    snow = plantCover("low-plant", season.x, open.mul(0.62).add(up.mul(0.22)).add(grain.sub(0.5).mul(0.9)));
  return plantSnow(c, snow);
};
const paintLow = (c: V3, k: F, tone: F, hue: F, open: F): { colour: V3; cut: F } => {
  const p5 = smoothstep(0.1, 0.28, c.r.sub(c.g)),
    p4 = smoothstep(0.03, 0.1, c.b.sub(c.g)),
    p3 = smoothstep(0.1, 0.28, c.r.sub(c.g)),
    petal = k.greaterThan(4.5).select(p5, k.greaterThan(3.5).select(p4, k.greaterThan(2.5).select(p3, float(0)))) as F,
    stale = k
      .greaterThan(4.5)
      .select(
        float(0),
        k
          .greaterThan(3.5)
          .select(
            p4.oneMinus().mul(smoothstep(0.04, 0.14, c.r.sub(c.g))),
            k.greaterThan(2.5).select(float(0), smoothstep(0, 0.05, c.r.sub(c.g)).mul(0.8)),
          ),
      ) as F,
    hue5 = hue
      .lessThan(0.4)
      .select(
        vec3(0.95, 0.1, 0.09),
        hue
          .lessThan(0.52)
          .select(vec3(1, 0.72, 0.1), hue.lessThan(0.64).select(vec3(1, 0.95, 0.88), vec3(0.95, 0.36, 0.52))),
      ),
    hue4 = hue
      .lessThan(0.36)
      .select(vec3(0.62, 0.42, 0.95), hue.lessThan(0.62).select(vec3(1, 0.94, 0.9), vec3(1, 0.36, 0.6))),
    hue3 = hue
      .lessThan(0.42)
      .or(season.z.greaterThan(0.1))
      .select(vec3(1, 0.95, 0.86), hue.lessThan(0.72).select(vec3(1, 0.66, 0.1), vec3(1, 0.44, 0.16))),
    dyed = k.greaterThan(4.5).select(hue5, k.greaterThan(3.5).select(hue4, hue3)) as V3,
    l = c.dot(vec3(0.3, 0.6, 0.1)) as F,
    leaf = mix(c, vec3(0.78, 1.16, 0.34).mul(l), stale.mul(0.65).add(0.35))
      .mul(mix(vec3(0.82, 0.96, 0.84), vec3(1.22, 1.1, 0.8), tone))
      .mul(1.3) as V3,
    spring = mix(leaf, l.mul(vec3(1.15, 1.6, 0.42)), season.z.mul(0.6)) as V3,
    dry = season.y.mul(1.3).sub(tone.mul(0.4)).max(garden.y).clamp(0, 1) as F,
    cut = k.greaterThan(2.5).and(k.lessThan(3.5)).and(petal.mul(dry).greaterThan(0.35)).select(float(1), float(0)) as F,
    straw = mix(spring, l.mul(k.lessThan(0.5).select(vec3(1.8, 1.05, 0.42), vec3(1.9, 1.5, 0.7))), dry.mul(0.85)) as V3,
    bloom = mix(dyed.mul(c.r.max(c.b)).mul(1.05), vec3(0.2, 0.125, 0.07).mul(l.mul(2).add(0.5)), dry) as V3,
    done = mix(straw, bloom, petal) as V3;
  return { colour: dusted(done, open, vec2(hue.mul(90), open.mul(9))), cut };
};
const turned = (p: V3, c: F, s: F): V3 => vec3(p.x.mul(c).sub(p.z.mul(s)), p.y, p.x.mul(s).add(p.z.mul(c))) as V3;
interface LowVars {
  tree: V4;
  kind: V4;
  pos: V3;
  norm: V3;
  uvAt: V2;
  ink: V3 | null;
  cs: F;
  sn: F;
  k: F;
  tone: F;
  hue: F;
  far: F;
  have: F;
  open: F;
  bend: F;
}
const lowShape = (v: LowVars) => (): { at: V3; up: V3 } => {
  const gust = vec2(0.8, 0.5)
      .mul(v.bend)
      .mul(
        now.time
          .mul(1.5)
          .add(v.tree.x.mul(0.5))
          .add(v.tree.y.mul(0.3))
          .sin()
          .mul(0.05)
          .add(now.time.mul(3.7).add(v.tree.x.mul(2.1)).add(v.pos.x.mul(5)).sin().mul(0.022)),
      ),
    at = turned(v.pos.mul(vec3(v.kind.x, v.tree.w, v.kind.x)), v.cs, v.sn)
      .add(vec3(gust.x, 0, gust.y))
      .mul(v.have)
      .add(vec3(v.tree.x, v.tree.z.sub(0.03), v.tree.y.negate())) as V3;
  return { at, up: turned(v.norm, v.cs, v.sn) };
};
const eachPage = eachObject<THREE.Texture>("page");
const lowPaintOf = (v: LowVars, source: THREE.Texture, card: boolean) => {
  const tex = (card
      ? texture(source, vec2(v.uvAt.x, v.uvAt.y.oneMinus())).depth(v.k.add(0.5).floor())
      : eachPage(texture(source, v.uvAt), (page) => page)) as unknown as V4,
    tx = v.uvAt.mul(vec2(1024, 512)),
    ddx = dFdx(tx),
    ddy = dFdy(tx),
    boost = log2(ddx.dot(ddx).max(ddy.dot(ddy)))
      .mul(0.5)
      .max(0)
      .mul(0.24)
      .add(1),
    paint = paintLow(tex.rgb as unknown as V3, v.k, v.tone, v.hue, v.open),
    kept = card ? smoothstep(12, 13.5, v.far) : smoothstep(13.5, 15, v.far).oneMinus(),
    hole = tex.a.mul(boost).mul(step(0.5, kept)).mul(paint.cut.oneMinus()) as F,
    pixel = (card ? paint.colour.mul(v.open.min(1)) : paint.colour.mul(v.open)) as V3;
  return { pixel, hole };
};
const lowSurface = (name: MaterialLook, source: THREE.Texture, card: boolean): Surface => {
  const made = new Surface(
    name,
    (): ReturnType<Surface["parts"]> => {
      const tree = attribute<"vec4">("tree", "vec4") as V4,
        kind = attribute<"vec4">("kind", "vec4") as V4,
        pos = positionGeometry as V3,
        norm = normalGeometry as V3,
        uvAt = uv() as V2,
        ink = card ? null : (attribute<"vec3">("color", "vec3") as V3),
        cs = kind.y.cos() as F,
        sn = kind.y.sin() as F,
        k = kind.z.sub(DAISY).abs().lessThan(0.5).and(season.z.greaterThan(MAY)).select(float(TULIP), kind.z) as F,
        tone = hashNode(tree.xy),
        hue = noiseAt(tree.xy.mul(0.13).add(5)),
        far = vec3(tree.x, tree.y, tree.z.add(0.3)).distance(eye) as F,
        have = dreamAt(tree.xy)
          .mul(risen(tree.xy, kind.w))
          .mul(smoothstep(88, 118, far).oneMinus())
          .mul(plantVisible(season.x)) as F,
        open = (card ? uvAt.y.mul(0.65).add(0.52) : ink!.r) as F,
        bend = (card ? uvAt.y.mul(uvAt.y).mul(tree.w) : ink!.g.mul(tree.w)) as F,
        v: LowVars = { tree, kind, pos, norm, uvAt, ink, cs, sn, k, tone, hue, far, have, open, bend };
      return { look: "cloth", ...lowPaintOf(v, source, card), shape: lowShape(v) };
    },
    THREE.DoubleSide,
  );
  return Object.assign(made, { alphaTest: 0.4 });
};
const cardShape = (() => {
  const at: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let k = 0; k < 3; k += 1) {
    const a = k * 1.047,
      c = Math.cos(a) * HALF_CARD,
      s = Math.sin(a) * HALF_CARD,
      o = k * 4,
      page = k % 2,
      flip = k === 2;
    for (const [side, up] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      at.push(c * side, up * HALF_CARD - 0.02, s * side);
      normal.push(c * side * 0.5, 0.86, s * side * 0.5);
      uv.push((page + ((flip ? -side : side) + 1) / 2) / 2, up);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g.setIndex(index);
})();
let cardLook: Surface | null = null;
const waiting = new Set<THREE.Mesh>();
const unseen = new THREE.MeshBasicMaterial({ visible: false });
export const cardsOf = (d: Drift) => {
  const g = new THREE.InstancedBufferGeometry(),
    each = new THREE.InstancedInterleavedBuffer(d.rows, ROW, 1);
  g.index = cardShape.index;
  Object.assign(g.attributes, cardShape.attributes);
  g.setAttribute("tree", new THREE.InterleavedBufferAttribute(each, 4, 0));
  g.setAttribute("kind", new THREE.InterleavedBufferAttribute(each, 4, 4));
  g.instanceCount = d.count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(d.x, d.z, -d.y), 98);
  const m = new THREE.Mesh(g, cardLook ?? unseen);
  if (!cardLook) waiting.add(m);
  m.receiveShadow = true;
  m.visible = false;
  m.renderOrder = 1;
  return m;
};

export const free = (m: THREE.Mesh) => {
  const { geometry } = m;
  waiting.delete(m);
  for (const name of Object.keys(cardShape.attributes)) geometry.deleteAttribute(name);
  geometry.setIndex(null);
  geometry.dispose();
};

export const nearBeds = (scene: THREE.Scene, plants: { page: THREE.Texture; shape: THREE.BufferGeometry }[]): Bed[] => {
  const look = lowSurface(identified(family("low", "near")), plants[0].page, false);
  return plants.map(({ page, shape }) => new Bed(scene, 700, [[shape, look, null, { page }]], "seen", true));
};
let beds: Bed[] | null = null;
const build = async (scene: THREE.Scene) => {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    kinds = [...LOW, "turf", "core"],
    sheet = packed<THREE.CompressedArrayTexture>("low-cards", true, { anisotropy: 4 });
  const [things, pages, all] = await Promise.all([
    Promise.all(kinds.map((kind) => modelOf(gltf, `/low/${kind}.glb`))),
    Promise.all(LOW.map((kind) => packed(`low-${kind}-page`, true))),
    sheet,
  ]);
  Object.assign(all, { isArrayTexture: true });
  cardLook = lowSurface(identified(family("low", "card")), all, true);
  for (const m of waiting) m.material = cardLook;
  waiting.clear();
  const shapeOf = (k: number) => plain(things[k].scene.getObjectByName("near") as THREE.Mesh),
    turf = (["turf", "core"] as const).map((kind, k) => {
      const m = new THREE.MeshStandardMaterial({
        map: pages[LOW.indexOf("meadow")],
        side: THREE.DoubleSide,
        alphaTest: 0.4,
      });
      named(family("low", kind), m);
      return new Bed(scene, 2600, [[shapeOf(LOW.length + k), m, null]], "seen", true);
    });
  return [
    ...nearBeds(
      scene,
      pages.map((page, k) => ({ page, shape: shapeOf(k) })),
    ),
    ...turf,
  ];
};
const sward = new Float32Array(9000 * ROW);
let mown = { x: 1e9, y: 1e9, near: "", count: 0 };
const mow = (drifts: Drift[]) => {
  const eye = uni.uMe.value,
    near = drifts.map((d) => `${d.x},${d.y}`).join(" "),
    wide = SOD + 1;
  if (Math.hypot(eye.x - mown.x, eye.y - mown.y) < 0.8 && near === mown.near) return;
  mown = { x: eye.x, y: eye.y, near, count: 0 };
  for (const d of drifts) {
    const i0 = Math.ceil(Math.max(eye.x - wide, d.x - HALF) / STEP),
      i1 = Math.floor(Math.min(eye.x + wide, d.x + HALF) / STEP),
      j0 = Math.ceil(Math.max(eye.y - wide, d.y - HALF) / STEP),
      j1 = Math.floor(Math.min(eye.y + wide, d.y + HALF) / STEP);
    for (let j = j0; j <= j1; j += 1)
      for (let i = i0; i <= i1; i += 1) {
        const one = hash(i * 1.37 + 0.5, j * 1.91 + 0.5),
          x = (i + one - 0.5) * STEP,
          y = (j + hash(j * 2.3 + 0.5, i * 1.7 + 0.5) - 0.5) * STEP;
        if (mown.count >= 9000 || (x - eye.x) ** 2 + (y - eye.y) ** 2 > wide * wide) continue;
        const u = x - d.x + HALF,
          v = y - d.y + HALF,
          room = roomAt(d.sod, u, v);
        if (room < 3) continue;
        sward.set(
          [
            x,
            y,
            groundAt(d.sod, u, v),
            (0.62 + 0.5 * one + 0.5 * smooth(x / 3, y / 3)) * Math.min(1, 0.4 + room / 12),
            1.7,
            one * 40,
            LOW.indexOf("meadow"),
            d.born,
          ],
          mown.count * ROW,
        );
        mown.count += 1;
      }
  }
};
const spread = (fine: Bed, core: Bed, view: THREE.Frustum) => {
  const [{ normal: a, constant: ac }, { normal: b, constant: bc }] = view.planes,
    eye = uni.uMe.value;
  for (let k = 0; k < mown.count; k += 1) {
    const x = sward[k * ROW],
      y = sward[k * ROW + 1],
      z = sward[k * ROW + 2],
      away = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z + 0.3 - eye.z) ** 2;
    if (away > SOD ** 2 || a.x * x + a.y * z - a.z * y + ac < -0.5 || b.x * x + b.y * z - b.z * y + bc < -0.5) continue;
    core.add(sward, k, 1.7);
    if (away < FINE ** 2) fine.add(sward, k, 1.7);
  }
};
const ball = new THREE.Sphere();
export const lows = (scene: THREE.Scene) => {
  return build(scene)
    .then((b) => {
      beds = b;
    })
    .catch((e) => {
      console.error("no low plants", e);
    });
};
export const underfoot = (view: THREE.Frustum, drifts: Iterable<Drift | null>) => {
  if (!beds) return;
  const eye = uni.uMe.value;
  for (const b of beds) b.count = 0;
  const here: Drift[] = [];
  for (const d of drifts) {
    if (!d || year.value.x >= 0.6 || Math.max(Math.abs(d.x - eye.x), Math.abs(d.y - eye.y)) > CELL / 2 + CLOSE[2])
      continue;
    here.push(d);
    for (let k = 0; k < d.count; k += 1) {
      const s = k * ROW,
        x = d.rows[s],
        y = d.rows[s + 1];
      if (
        Math.abs(x - eye.x) > CLOSE[2] ||
        Math.abs(y - eye.y) > CLOSE[2] ||
        Math.hypot(x - eye.x, y - eye.y, d.rows[s + 2] + 0.3 - eye.z) > CLOSE[2]
      )
        continue;
      ball.center.set(x, d.rows[s + 2] + 0.4, -y);
      ball.radius = 1.4;
      if (view.intersectsSphere(ball))
        beds[d.rows[s + 6] === DAISY && year.value.z > MAY ? TULIP : d.rows[s + 6]].add(d.rows, k, d.rows[s + 4]);
    }
  }
  if (quality().grass && uni.uWave.value.z > 1 && year.value.x < 0.6) {
    mow(here);
    spread(beds[LOW.length], beds[LOW.length + 1], view);
  }
  for (const b of beds) b.close();
};
