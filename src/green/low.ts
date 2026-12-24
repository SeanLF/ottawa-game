import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CELL, HALF, patch, uni } from "../core";
import { LOW, type Low } from "./kinds";
import { Bed, hash, plain, range, ROW, shine, smooth, thinned } from "./trees";

const CLOSE = [15, 16.5, 18], HALF_CARD = 0.74;
export interface Drift { rows: Float32Array; count: number; x: number; y: number; z: number }

const choose = (x: number, y: number, shade: boolean, shore: number): Low => {
  const one = hash(x * 2.3, y * 1.9) - 0.5, bloom = smooth(x / 9 + 3, y / 9 + 60) + one * 0.16, green = smooth(x / 13, y / 13 + 40) + one * 0.2;
  if (shore < 5) return one < 0.28 ? "sedge" : "fern";
  if (shade) return green > 0.3 ? "fern" : bloom > 0.55 ? "pink" : "meadow";
  if (bloom > 0.66) return "daisy";
  if (bloom < 0.3) return "pink";
  return green > 0.68 ? "fern" : green < 0.4 ? "sedge" : "meadow";
};
export const drift = (S: Float32Array, T: Float32Array, born: number, x0: number, y0: number, z: number, edges: (x: number, y: number) => number[]): Drift => {
  const count = S.length / 4, rows = new Float32Array(count * ROW), under = new Uint8Array(64 * 64);
  for (let k = 0; k < T.length; k += 6) {
    const r = Math.ceil(T[k + 4] * 0.45), a = Math.floor((T[k] - x0) / 2), b = Math.floor((T[k + 1] - y0) / 2);
    for (let j = Math.max(0, b - r); j <= Math.min(63, b + r); j += 1) for (let i = Math.max(0, a - r); i <= Math.min(63, a + r); i += 1) if (Math.hypot(i - a, j - b) <= r) under[j * 64 + i] = 1;
  }
  for (let k = 0; k < count; k += 1) {
    const [x, y, ground, size] = S.subarray(k * 4, k * 4 + 4), cell = Math.max(0, Math.min(63, Math.floor((y - y0) / 2))) * 64 + Math.max(0, Math.min(63, Math.floor((x - x0) / 2))), high = 0.68 + 0.42 * size;
    rows.set([x, y, ground, high, high * (0.95 + 0.2 * hash(x, y * 3.7)), hash(x * 3.1, y * 2.3) * 6.283, LOW.indexOf(choose(x, y, under[cell] === 1, edges(x - x0, y - y0)[1])), born], k * ROW);
  }
  return { rows, count, x: x0 + HALF, y: y0 + HALF, z };
};

const stand = `
vKind = kind.z; vTone = hash2(tree.xy); vHue = noise2(tree.xy * 0.13 + 5.0); vFar = distance(vec3(tree.xy, tree.z + 0.3), uMe); float cs = cos(kind.y), sn = sin(kind.y);
float t0 = clamp((uT - kind.w - distance(tree.xy, uMe.xy) * 0.0025 - 0.6) / 1.2, 0.0, 1.0), have = dreamAt(tree.xy) * (1.0 - pow(1.0 - t0, 3.0)) * (1.0 - smoothstep(88.0, 118.0, vFar));
vec3 pp = position * vec3(kind.x, tree.w, kind.x); pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs);`;
const settle = "vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs)); transformed = pp * have + vec3(tree.x, tree.z - 0.03, -tree.y);";
const wind = (bend: string) => `pp.xz += vec2(0.8, 0.5) * ${bend} * (0.05 * sin(uT * 1.5 + tree.x * 0.5 + tree.y * 0.3) + 0.022 * sin(uT * 3.7 + tree.x * 2.1 + position.x * 5.0));`;
const vary = "varying float vKind; varying float vTone; varying float vHue; varying float vFar; varying float vOpen;";
const head = `attribute vec4 tree; attribute vec4 kind; ${vary}`;
const tail = `${vary} ${thinned}
vec3 paint(vec3 c) {
  float petal = 0.0, stale = 0.0; vec3 hue = vec3(1.0);
  if (vKind > 3.5) { petal = smoothstep(0.03, 0.10, c.b - c.g); stale = (1.0 - petal) * smoothstep(0.04, 0.14, c.r - c.g); hue = vHue < 0.36 ? vec3(0.62, 0.42, 0.95) : vHue < 0.62 ? vec3(1.0, 0.94, 0.90) : vec3(1.0, 0.36, 0.60); }
  else if (vKind > 2.5) { petal = smoothstep(0.10, 0.28, c.r - c.g); hue = vHue < 0.42 ? vec3(1.0, 0.95, 0.86) : vHue < 0.72 ? vec3(1.0, 0.66, 0.10) : vec3(1.0, 0.44, 0.16); }
  float l = dot(c, vec3(0.3, 0.6, 0.1)); vec3 leaf = mix(c, vec3(0.7, 1.05, 0.32) * l, 0.35 + 0.65 * stale) * mix(vec3(0.82, 0.96, 0.84), vec3(1.22, 1.10, 0.80), vTone) * 1.15;
  return mix(leaf, hue * max(c.r, c.b) * 1.05, petal);
}`;
const keep = "diffuseColor.a *= 1.0; if (kept() < 0.5) discard;";
const clear = (at: string, size: string) => `vec2 tx = ${at} * ${size}, ddx = dFdx(tx), ddy = dFdy(tx); diffuseColor.a *= 1.0 + 0.35 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy))));`;

const cardShape = (() => {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k < 3; k += 1) {
    const a = k * 1.047, c = Math.cos(a) * HALF_CARD, s = Math.sin(a) * HALF_CARD, o = k * 4, page = k % 2, flip = k === 2;
    for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { at.push(c * side, up * HALF_CARD - 0.02, s * side); normal.push(c * side * 0.5, 0.86, s * side * 0.5); uv.push((page + ((flip ? -side : side) + 1) / 2) / 2, up); }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g.setIndex(index);
})();
const cards = { cards: { value: null as THREE.DataArrayTexture | null } };
const cardMaterial = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }), "low-card", `${head} varying vec2 vAt;`, `${stand} vAt = uv; vOpen = 0.34 + 0.85 * uv.y; ${wind("uv.y * uv.y * tree.w")} ${settle}`, `${tail} varying vec2 vAt; uniform highp sampler2DArray cards;`, {
  map_fragment: `${keep} diffuseColor = texture(cards, vec3(vAt.x, 1.0 - vAt.y, vKind)); ${clear("vAt", "vec2(1024.0, 512.0)")} diffuseColor.rgb = paint(diffuseColor.rgb) * min(1.0, vOpen);`,
  normal_fragment_begin: "normal = normalize(vNormal); nonPerturbedNormal = normal;",
  lights_fragment_begin: shine("1.0"),
}, cards);
cardMaterial.defines = { ...cardMaterial.defines, ...range(CLOSE, null) };
export const cardsOf = (d: Drift) => {
  const g = new THREE.InstancedBufferGeometry(), each = new THREE.InstancedInterleavedBuffer(d.rows, ROW, 1);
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

let beds: Bed[] | null = null, asked = false;
const build = async (scene: THREE.Scene) => {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), pictures = new THREE.TextureLoader().setPath("/low/"), sheets = await Promise.all(LOW.map((k) => new THREE.ImageLoader().loadAsync(`/low/${k}-cards.webp`))), { width: w, height: h } = sheets[0], data = new Uint8Array(w * h * 4 * LOW.length), c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  for (const [k, i] of sheets.entries()) { c.clearRect(0, 0, w, h); c.drawImage(i, 0, 0); data.set(c.getImageData(0, 0, w, h).data, k * w * h * 4); }
  const all = new THREE.DataArrayTexture(data, w, h, LOW.length);
  Object.assign(all, { format: THREE.RGBAFormat, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  cards.cards.value = all;
  return Promise.all(LOW.map(async (kind) => {
    const [thing, map] = await Promise.all([gltf.loadAsync(`/low/${kind}.glb`), pictures.loadAsync(`${kind}-page.webp`)]);
    Object.assign(map, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 8 });
    const m = patch(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }), "low-near", `${head} attribute vec3 color;`, `${stand} vOpen = color.r; ${wind("color.g * tree.w")} ${settle}`, tail, {
      map_fragment: `${keep} ${clear("vMapUv", "vec2(1024.0, 512.0)")} diffuseColor.rgb = paint(diffuseColor.rgb) * vOpen;`,
      normal_fragment_begin: "normal = normalize(vNormal); nonPerturbedNormal = normal;",
      lights_fragment_begin: shine("1.0"),
    });
    m.defines = { ...m.defines, ...range(null, CLOSE) };
    return new Bed(scene, 500, [[plain(thing.scene.getObjectByName("near") as THREE.Mesh), m, null]], "seen", true);
  }));
};
const ball = new THREE.Sphere();
export const underfoot = (scene: THREE.Scene, view: THREE.Frustum, drifts: Iterable<Drift | null>) => {
  if (!asked) { asked = true; build(scene).then((b) => { beds = b; }, (e) => { console.error("no low plants", e); }); }
  if (!beds) return;
  const eye = uni.uMe.value;
  for (const b of beds) b.count = 0;
  for (const d of drifts) {
    if (!d || Math.max(Math.abs(d.x - eye.x), Math.abs(d.y - eye.y)) > CELL / 2 + CLOSE[2]) continue;
    for (let k = 0; k < d.count; k += 1) {
      const s = k * ROW, x = d.rows[s], y = d.rows[s + 1];
      if (Math.abs(x - eye.x) > CLOSE[2] || Math.abs(y - eye.y) > CLOSE[2] || Math.hypot(x - eye.x, y - eye.y, d.rows[s + 2] + 0.3 - eye.z) > CLOSE[2]) continue;
      ball.center.set(x, d.rows[s + 2] + 0.4, -y);
      ball.radius = 1.4;
      if (view.intersectsSphere(ball)) beds[d.rows[s + 6]].add(d.rows, k, d.rows[s + 4]);
    }
  }
  for (const b of beds) b.close();
};
