import { family, identified, optionsOf } from "../contracts/material-looks.ts";
import { modelOf } from "../packed/binary";
import * as THREE from "three";
import { quality } from "../detail/settings";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CELL, HALF, patch, uni } from "../core/core";
import { packed } from "../packed/packed";
import { LOW, type Low } from "./kinds";
import { drawnAt, seat, steep } from "./ground";
import { sow } from "./lawn";
import { Bed, hash, plain, range, ROW, season, shine, smooth, thinned, world, year } from "./common";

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

const stand = `
vKind = kind.z; if (abs(vKind - ${DAISY.toFixed(1)}) < 0.5 && uSeason.z > ${MAY.toFixed(1)}) vKind = ${TULIP.toFixed(1)}; vTone = hash2(tree.xy); vHue = noise2(tree.xy * 0.13 + 5.0); vFar = distance(vec3(tree.xy, tree.z + 0.3), uMe); float cs = cos(kind.y), sn = sin(kind.y);
float t0 = risen(tree.xy, kind.w, 1.2, 1.2), have = dreamAt(tree.xy) * t0 * (1.0 - smoothstep(88.0, 118.0, vFar)) * (1.0 - smoothstep(0.25, 0.6, uSeason.x));
vec3 pp = position * vec3(kind.x, tree.w, kind.x); pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs);`;
const short = (reach: number) =>
  `have *= 1.0 - smoothstep(${(reach * 0.55).toFixed(1)}, ${reach.toFixed(1)}, vFar); have = max(have, 0.001);`;
const settle =
  "vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs)); transformed = pp * have + vec3(tree.x, tree.z - 0.03, -tree.y);";
const wind = (bend: string) =>
  `pp.xz += vec2(0.8, 0.5) * ${bend} * (0.05 * sin(uT * 1.5 + tree.x * 0.5 + tree.y * 0.3) + 0.022 * sin(uT * 3.7 + tree.x * 2.1 + position.x * 5.0));`;
const vary = "varying float vKind; varying float vTone; varying float vHue; varying float vFar; varying float vOpen;";
const head = `attribute vec4 tree; attribute vec4 kind; ${vary}`;
const tail = `${vary} ${thinned}
${season}
vec3 paint(vec3 c) {
  float petal = 0.0, stale = 0.0; vec3 hue = vec3(1.0);
  if (vKind > 4.5) { petal = smoothstep(0.10, 0.28, c.r - c.g); hue = vHue < 0.40 ? vec3(0.95, 0.10, 0.09) : vHue < 0.52 ? vec3(1.0, 0.72, 0.10) : vHue < 0.64 ? vec3(1.0, 0.95, 0.88) : vec3(0.95, 0.36, 0.52); }
  else if (vKind > 3.5) { petal = smoothstep(0.03, 0.10, c.b - c.g); stale = (1.0 - petal) * smoothstep(0.04, 0.14, c.r - c.g); hue = vHue < 0.36 ? vec3(0.62, 0.42, 0.95) : vHue < 0.62 ? vec3(1.0, 0.94, 0.90) : vec3(1.0, 0.36, 0.60); }
  else if (vKind > 2.5) { petal = smoothstep(0.10, 0.28, c.r - c.g); hue = vHue < 0.42 || uSeason.z > 0.1 ? vec3(1.0, 0.95, 0.86) : vHue < 0.72 ? vec3(1.0, 0.66, 0.10) : vec3(1.0, 0.44, 0.16); }
  else stale = 0.8 * smoothstep(0.0, 0.05, c.r - c.g);
  float l = dot(c, vec3(0.3, 0.6, 0.1)); vec3 leaf = mix(c, vec3(0.78, 1.16, 0.34) * l, 0.35 + 0.65 * stale) * mix(vec3(0.82, 0.96, 0.84), vec3(1.22, 1.10, 0.80), vTone) * 1.3;
  leaf = mix(leaf, l * vec3(1.15, 1.6, 0.42), uSeason.z * 0.6); 
#ifdef TURF
  float dry = clamp(uGarden.x * 1.25 - vTone * 0.25, 0.0, 1.0);
#else
  float dry = clamp(max(uSeason.y * 1.3 - vTone * 0.4, uGarden.y), 0.0, 1.0); if (vKind > 2.5 && vKind < 3.5 && petal * dry > 0.35) discard;
#endif
  leaf = mix(leaf, l * (vKind < 0.5 ? vec3(1.8, 1.05, 0.42) : vec3(1.9, 1.5, 0.70)), dry * 0.85);
  vec3 done = mix(leaf, mix(hue * max(c.r, c.b) * 1.05, vec3(0.20, 0.125, 0.07) * (0.5 + 2.0 * l), dry), petal); dust(done, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.9, vOpen, vec2(vHue * 90.0, vOpen * 9.0)); return done;
}`;
const keep = "diffuseColor.a *= 1.0; if (kept() < 0.5) discard;";
const clear = (at: string, size: string) =>
  `vec2 tx = ${at} * ${size}, ddx = dFdx(tx), ddy = dFdy(tx); diffuseColor.a *= 1.0 + 0.24 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy))));`;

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
const cards = { ...world, cards: { value: null as THREE.Texture | null } };
const cardMaterial = patch(
  new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }),
  identified(family("low", "card")),
  `${head} varying vec2 vAt;`,
  `${stand} vAt = uv; vOpen = 0.52 + 0.65 * uv.y; ${wind("uv.y * uv.y * tree.w")} ${settle}`,
  `${tail} varying vec2 vAt; uniform highp sampler2DArray cards;`,
  {
    map_fragment: `${keep} diffuseColor = texture(cards, vec3(vAt.x, 1.0 - vAt.y, vKind)); ${clear("vAt", "vec2(1024.0, 512.0)")} diffuseColor.rgb = paint(diffuseColor.rgb) * min(1.0, vOpen);`,
    normal_fragment_begin: "normal = normalize(vNormal); nonPerturbedNormal = normal;",
    lights_fragment_begin: shine("1.0"),
  },
  cards,
);
cardMaterial.defines = { ...cardMaterial.defines, ...range(CLOSE, null) };
export const cardsOf = (d: Drift) => {
  const g = new THREE.InstancedBufferGeometry(),
    each = new THREE.InstancedInterleavedBuffer(d.rows, ROW, 1);
  g.index = cardShape.index;
  Object.assign(g.attributes, cardShape.attributes);
  g.setAttribute("tree", new THREE.InterleavedBufferAttribute(each, 4, 0));
  g.setAttribute("kind", new THREE.InterleavedBufferAttribute(each, 4, 4));
  g.instanceCount = d.count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(d.x, d.z, -d.y), 98);
  const m = new THREE.Mesh(g, cardMaterial);
  m.receiveShadow = true;
  m.visible = false;
  m.renderOrder = 1;
  return m;
};

export const free = ({ geometry }: THREE.Mesh) => {
  for (const name of Object.keys(cardShape.attributes)) geometry.deleteAttribute(name);
  geometry.setIndex(null);
  geometry.dispose();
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
  cards.cards.value = all;
  return kinds.map((kind, k) => {
    const thing = things[k],
      turf = kind === "turf" || kind === "core",
      m = patch(
        new THREE.MeshLambertMaterial({
          map: pages[turf ? LOW.indexOf("meadow") : k],
          side: THREE.DoubleSide,
          alphaTest: 0.4,
          alphaToCoverage: true,
        }),
        identified(family("low", turf ? kind : "near")),
        `${head} attribute vec3 color;`,
        `${stand} vOpen = color.r; ${turf ? short(kind === "turf" ? FINE : SOD) : ""} ${wind("color.g * tree.w")} ${settle}`,
        tail,
        {
          map_fragment: `${keep} ${clear("vMapUv", "vec2(1024.0, 512.0)")} diffuseColor.rgb = paint(diffuseColor.rgb) * vOpen;`,
          normal_fragment_begin: "normal = normalize(vNormal); nonPerturbedNormal = normal;",
          lights_fragment_begin: shine("1.0"),
        },
        world,
      );
    m.defines = { ...m.defines, ...(turf ? { TURF: 1 } : {}), ...range(null, turf ? null : CLOSE) };
    return new Bed(
      scene,
      turf ? 2600 : 700,
      [[plain(thing.scene.getObjectByName("near") as THREE.Mesh), m, null]],
      "seen",
      true,
    );
  });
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
  sow().catch((e) => {
    console.error("no lawn grain", e);
  });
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
