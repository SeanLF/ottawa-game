import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CELL, HALF, patch, sunWay, uni } from "../core";
import { FRAMES, KINDS, type Kind, type Shape } from "./kinds";
import { underfoot, type Drift } from "./low";

export const ROW = 8;
const NEAR = [30, 32, 34], FAR = [96, 100, 104], CAST = 60;
const BARK: Record<Kind, string> = { maple: "oak", oak: "oak", linden: "willow", locust: "willow", elm: "oak", birch: "birch", spruce: "pine", willow: "willow", bloom: "willow" };
const shapes = new Map<Kind, Shape>();
export interface Grove { rows: Float32Array; type: Uint8Array; count: number; x: number; y: number; z: number; low: Drift | null }

export const hash = (x: number, y: number) => { let a = (x * 0.1031) % 1, b = (y * 0.1031) % 1, c = a; if (a < 0) a += 1, c += 1; if (b < 0) b += 1; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; const v = ((a + b) * c) % 1; return v < 0 ? v + 1 : v; };
export const smooth = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const pick = (x: number, y: number, high: number, wide: number, shore: number, road: number): Kind => {
  const one = hash(x * 1.7, y * 1.3), grove = smooth(x / 46 + 9, y / 46), other = smooth(x / 60, y / 60 + 31), lean = high / wide / 2, row = smooth(x / 90 + 50, y / 90);
  if (shore < 6.5 && high > 5.5 && one < 0.6) return "willow";
  if (high < 5) return one < 0.5 ? "bloom" : one < 0.8 ? "locust" : "maple";
  if (road < 7) return row < 0.35 ? (one < 0.8 ? "locust" : "maple") : row < 0.55 ? (one < 0.8 ? "linden" : "elm") : one < 0.75 ? "maple" : "linden";
  if (grove > 0.72) return one < 0.7 ? "spruce" : "birch";
  if (other > 0.7) return one < 0.6 ? "birch" : "maple";
  if (lean < 1.42) return one < 0.4 ? "oak" : one < 0.7 ? "elm" : "maple";
  return one < 0.36 ? "maple" : one < 0.52 ? "oak" : one < 0.7 ? "linden" : one < 0.8 ? "locust" : one < 0.88 ? "birch" : one < 0.95 ? "elm" : "spruce";
};
const board = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
export const edgesOf = (mask: HTMLImageElement | ImageBitmap) => {
  const w = board.canvas.width = mask.width, h = board.canvas.height = mask.height;
  board.drawImage(mask, 0, 0);
  const d = board.getImageData(0, 0, w, h).data, lawn = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k += 1) lawn[k] = Math.max(0, 128 - Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2] + 6));
  return { edges: (x: number, y: number) => { const o = (Math.max(0, Math.min(h - 1, Math.floor(y / CELL * h))) * w + Math.max(0, Math.min(w - 1, Math.floor(x / CELL * w)))) * 4; return [-(d[o] / 255 - 0.502) * 15.94, -(d[o + 2] / 255 - 0.502) * 15.94]; }, lawn, w };
};
export const sow = (T: Float32Array, born: number, x0: number, y0: number, z: number, edges: (x: number, y: number) => number[], sort: Float32Array): Grove => {
  const count = T.length / 6, rows = new Float32Array(count * ROW), type = new Uint8Array(count);
  for (let k = 0; k < count; k += 1) {
    const [x, y, ground, high, wide, dream] = T.subarray(k * 6, k * 6 + 6), [road, shore] = edges(x - x0, y - y0), kind = KINDS[(sort[k] ?? 0) - 1] ?? pick(x, y, high, wide, shore, road);
    type[k] = KINDS.indexOf(kind);
    rows.set([x, y, ground, high, wide, hash(x * 3.1, y * 2.3) * 6.283, type[k] * 2 + (dream > 0.5 ? 1 : 0), born], k * ROW);
  }
  return { rows, type, count, x: x0 + HALF, y: y0 + HALF, z, low: null };
};

const head = `
attribute vec4 tree; attribute vec4 kind; varying float vTone; varying float vFar; varying float vType; varying float vWarm;
#ifdef LEAF
attribute vec3 color; varying float vOpen;
#endif`;
const stand = `
float dreamOnly = mod(kind.z, 2.0), have = mix(1.0, dreamAt(tree.xy), dreamOnly), t0 = clamp((uT - kind.w - distance(tree.xy, uMe.xy) * 0.0025 - 0.5) / 1.6, 0.0, 1.0); have *= 1.0 - pow(1.0 - t0, 3.0);
vType = floor(kind.z * 0.5 + 0.01); vTone = hash2(tree.xy); vWarm = hash2(tree.yx + 17.0); float high = tree.w, cs = cos(kind.y), sn = sin(kind.y); vec3 size3 = vec3(kind.x, high, kind.x);
vFar = distance(vec3(tree.x, tree.y, tree.z + high * 0.5), uMe);
float lean = (sin(uT * 0.8 + tree.x * 0.11 + tree.y * 0.07) + 0.5 * sin(uT * 1.9 + tree.x * 0.3)) * 0.006 * high;`;
const body = `${stand}
vec3 pp = position * size3; pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs); pp.xz += vec2(0.8, 0.5) * lean * position.y * position.y;
#ifdef LEAF
vOpen = color.r; pp += vec3(0.6, 0.35, 0.5) * 0.035 * color.g * sin(uT * (1.6 + color.b * 1.4) + color.b * 40.0 + tree.x);
#endif
#ifndef DARK
vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs));
#endif
transformed = pp * have + vec3(tree.x, tree.z - 0.06, -tree.y);`;
const flatHead = `
attribute vec4 tree; attribute vec4 kind; varying float vTone; varying float vFar; varying float vType; varying float vWarm;
uniform float ball[${KINDS.length}]; varying vec2 vAt0; varying vec2 vAt1; varying vec2 vAt2; flat varying vec2 vCell; flat varying vec3 vPart; flat varying float vTurn; varying vec3 vSide; varying vec3 vUp; varying vec3 vOut;
vec3 unfold(vec2 e) { vec2 a = vec2(e.x + e.y, e.x - e.y) * 0.5; return normalize(vec3(a.x, 1.0 - abs(a.x) - abs(a.y), a.y)); }
vec2 onto(vec3 p, vec2 at) { vec3 z = unfold(at / ${(FRAMES - 1).toFixed(1)} * 2.0 - 1.0), x = normalize(cross(vec3(0, 1, 0), z)), y = cross(z, x); return vec2(dot(p, x), -dot(p, y)) * 0.5 + 0.5; }`;
const flatBody = `${stand}
float r0 = ball[int(vType)]; vec3 heart = vec3(tree.x, tree.z + high * 0.5 - 0.06, -tree.y);
#ifdef CASTER
vec3 look = vec3(${[sunWay.x, sunWay.y, sunWay.z].map((v) => v.toFixed(5)).join(", ")});
#else
vec3 look = vec3(uMe.x, uMe.z, -uMe.y) - heart; float reach = length(look);
#endif
vec3 see = normalize(vec3(look.x * cs + look.z * sn, look.y, -look.x * sn + look.z * cs) / size3); see.y = max(see.y, 0.02); see = normalize(see);
vec3 fold = see / (abs(see.x) + abs(see.y) + abs(see.z)); vec2 grid = (vec2(fold.x + fold.z, fold.x - fold.z) * 0.5 + 0.5) * ${(FRAMES - 1).toFixed(1)}; vCell = clamp(floor(grid), 0.0, ${(FRAMES - 2).toFixed(1)}); vec2 part = clamp(grid - vCell, 0.0, 1.0);
vTurn = step(part.y, part.x); vPart = part.x > part.y ? vec3(1.0 - part.x, part.x - part.y, part.y) : vec3(1.0 - part.y, part.y - part.x, part.x);
vec3 side = normalize(cross(vec3(0, 1, 0), see)), over = cross(see, side), pp = side * position.x + over * position.y;
vAt0 = onto(pp, vCell); vAt1 = onto(pp, vCell + (vTurn > 0.5 ? vec2(1, 0) : vec2(0, 1))); vAt2 = onto(pp, vCell + 1.0);
pp *= r0 * size3; pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs); pp += vec3(0.0, high * 0.5, 0.0);
transformed = pp * have + vec3(tree.x, tree.z - 0.06, -tree.y);
#ifndef CASTER
transformed = mix(transformed, vec3(uMe.x, uMe.z, -uMe.y), min(0.4, 0.55 * high / reach));
vSide = mat3(viewMatrix) * vec3(side.x * cs - side.z * sn, side.y, side.x * sn + side.z * cs); vUp = mat3(viewMatrix) * vec3(over.x * cs - over.z * sn, over.y, over.x * sn + over.z * cs); vOut = mat3(viewMatrix) * vec3(see.x * cs - see.z * sn, see.y, see.x * sn + see.z * cs);
#endif`;
export const thinned = `float kept() { return min(1.0 - smoothstep(FADE_OUT.x, FADE_OUT.y, vFar), smoothstep(FADE_IN.x, FADE_IN.y, vFar)); }`;
const tail = `varying float vTone; varying float vFar; varying float vType; varying float vWarm;
#ifdef LEAF
varying float vOpen;
#endif
#ifdef FLAT
uniform highp sampler2DArray page; uniform highp sampler2DArray way; varying vec2 vAt0; varying vec2 vAt1; varying vec2 vAt2; flat varying vec2 vCell; flat varying vec3 vPart; flat varying float vTurn; varying vec3 vSide; varying vec3 vUp; varying vec3 vOut;
vec4 leafy(highp sampler2DArray t, vec2 at, vec2 cell) { vec2 q = clamp(at, 0.004, 0.996); return textureGrad(t, vec3((cell + q) / ${FRAMES.toFixed(1)}, vType), dFdx(at) / ${FRAMES.toFixed(1)}, dFdy(at) / ${FRAMES.toFixed(1)}); }
vec4 three3(highp sampler2DArray t) { return leafy(t, vAt0, vCell) * vPart.x + leafy(t, vAt1, vCell + (vTurn > 0.5 ? vec2(1, 0) : vec2(0, 1))) * vPart.y + leafy(t, vAt2, vCell + 1.0) * vPart.z; }
#endif
${thinned}
vec3 dye(vec3 c) {
  float l = dot(c, vec3(0.3, 0.6, 0.1)); vec3 base = vType < 0.5 ? vec3(0.80, 0.82, 0.95) : vType < 1.5 ? vec3(0.98, 0.95, 0.80) : vType < 2.5 ? vec3(1.10, 1.02, 0.95) : vType < 3.5 ? vec3(0.95, 1.0, 0.80) : vType < 4.5 ? vec3(1.0, 0.95, 0.72) : vType < 5.5 ? vec3(0.78, 0.86, 0.72) : vType < 6.5 ? vec3(0.62, 0.78, 0.92) : vType < 7.5 ? vec3(0.80, 0.98, 0.95) : vec3(1.0, 1.0, 1.0);
  c = mix(vec3(l), c, 0.74) * base * mix(vec3(0.74, 0.86, 0.80), vec3(1.16, 1.06, 0.84), vTone);
  bool turns = vWarm < 0.10 && (vType < 0.5 || (vType > 4.5 && vType < 5.5)); return turns ? l * (vTone < 0.45 ? vec3(2.0, 0.92, 0.28) : vec3(1.8, 1.32, 0.34)) : c;
}`;
const fade = "diffuseColor.a *= kept(); if (diffuseColor.a <= 0.0) discard;";
export const shine = (dim: string) => `
{ float back = saturate(dot(-normal, directLight.direction)) * 0.55 + 0.14, glow = pow(saturate(dot(-geometryViewDir, directLight.direction)), 4.0) * 0.6; vec3 through = mix(directLight.color, directionalLights[0].color, 0.45); reflectedLight.directDiffuse *= ${dim}; reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.17, 0.20, 0.21) * (1.0 - 0.94 * uNight); reflectedLight.directDiffuse += through * diffuseColor.rgb * vec3(1.1, 1.1, 0.5) * (back + glow) * 0.36 * ${dim}; }`;
export const range = (from: number[] | null, to: number[] | null) => ({ FADE_IN: from ? `vec2(${from[0].toFixed(1)}, ${from[1].toFixed(1)})` : "vec2(-2.0, -1.0)", FADE_OUT: to ? `vec2(${to[1].toFixed(1)}, ${to[2].toFixed(1)})` : "vec2(1e6, 2e6)" });

const loader = new THREE.TextureLoader().setPath("/trees/");
const picture = async (file: string, colour: boolean) => { const t = await loader.loadAsync(file); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = true; return t; };
const stack = async (tail: string, colour: boolean) => {
  const all = await Promise.all(KINDS.map((k) => new THREE.ImageLoader().loadAsync(`/trees/${k}-${tail}.webp`))), size = all[0].width, data = new Uint8Array(size * size * 4 * all.length), c = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true })!;
  for (const [k, i] of all.entries()) { c.drawImage(i, 0, 0); data.set(c.getImageData(0, 0, size, size).data, k * size * size * 4); }
  const t = new THREE.DataArrayTexture(data, size, size, all.length);
  Object.assign(t, { format: THREE.RGBAFormat, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return t;
};
export const plain = (o: THREE.Mesh) => {
  const g = new THREE.BufferGeometry(), from = o.geometry as THREE.BufferGeometry, v = new THREE.Vector3();
  o.updateWorldMatrix(true, false);
  for (const name of ["position", "normal", "uv", "color"]) {
    const a = from.attributes[name];
    if (!a) continue;
    if (name !== "position") { g.setAttribute(name, a); continue; }
    const at = new Float32Array(a.count * 3);
    for (let k = 0; k < a.count; k += 1) v.fromBufferAttribute(a, k).applyMatrix4(o.matrixWorld).toArray(at, k * 3);
    g.setAttribute(name, new THREE.BufferAttribute(at, 3));
  }
  return g.setIndex(from.index);
};

export class Bed {
  data: Float32Array; count = 0; buffer: THREE.InstancedInterleavedBuffer; geometries: THREE.InstancedBufferGeometry[] = [];
  constructor(scene: THREE.Scene, private room: number, parts: [THREE.BufferGeometry, THREE.Material, THREE.Material | null][], how: "seen" | "shadow", receive: boolean) {
    this.data = new Float32Array(room * ROW);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, ROW, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    for (const [shape, material, depth] of parts) {
      const g = new THREE.InstancedBufferGeometry(), m = new THREE.Mesh(g, material);
      g.index = shape.index;
      Object.assign(g.attributes, shape.attributes);
      g.setAttribute("tree", new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
      g.setAttribute("kind", new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
      g.instanceCount = 0;
      m.frustumCulled = false;
      m.receiveShadow = receive;
      m.renderOrder = 1;
      if (how === "shadow") {
        m.castShadow = true;
        m.customDepthMaterial = depth!;
        m.onBeforeShadow = () => { g.instanceCount = this.count; };
        m.onBeforeRender = () => { g.instanceCount = 0; };
      } else this.geometries.push(g);
      scene.add(m);
    }
  }
  add(rows: Float32Array, k: number, wide: number) {
    if (this.count >= this.room) return;
    const o = this.count * ROW, s = k * ROW, d = this.data;
    d[o] = rows[s]; d[o + 1] = rows[s + 1]; d[o + 2] = rows[s + 2]; d[o + 3] = rows[s + 3]; d[o + 4] = wide; d[o + 5] = rows[s + 5]; d[o + 6] = rows[s + 6]; d[o + 7] = rows[s + 7];
    this.count += 1;
  }
  close() {
    for (const g of this.geometries) g.instanceCount = this.count;
    if (!this.count) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * ROW);
    this.buffer.needsUpdate = true;
  }
}

interface Beds { near: Bed[]; middle: Bed[]; far: Bed; shade: Bed[]; shadeFar: Bed }
const build = async (scene: THREE.Scene): Promise<Beds> => {
  const sizes = await (await fetch("/trees/shapes.json")).json() as Record<Kind, Shape>, gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [page, way] = await Promise.all([stack("page", true), stack("way", false)]);
  const near: Bed[] = [], middle: Bed[] = [], shade: Bed[] = [], hidden = (map: THREE.Texture | null, alphaTest: number) => new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
  const soft = { map_fragment: "vec2 tx = vMapUv * 512.0, ddx = dFdx(tx), ddy = dFdy(tx); diffuseColor.a *= 1.0 + 0.28 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy))));" };
  await Promise.all(KINDS.map(async (kind, n) => {
    shapes.set(kind, sizes[kind]);
    const [thing, leaf, clump, bark, rough] = await Promise.all([gltf.loadAsync(`/trees/${kind}.glb`), picture(`${kind}-leaf.webp`, true), picture(`${kind}-clump.webp`, true), picture(`bark-${BARK[kind]}-color.webp`, true), picture(`bark-${BARK[kind]}-normal.webp`, false)]), part = (name: string) => plain(thing.scene.getObjectByName(name) as THREE.Mesh);
    for (const t of [bark, rough]) t.repeat.set(2, 1);
    const leaves = (map: THREE.Texture, from: number[] | null, to: number[] | null, key: string) => { const m = patch(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), `leaf-${key}`, head, body, tail, { map_fragment: `${soft.map_fragment} diffuseColor.rgb = dye(diffuseColor.rgb) * (0.30 + 0.70 * vOpen);`, normal_fragment_begin: "normal = normalize(vNormal); nonPerturbedNormal = normal;", alphatest_fragment: fade, lights_fragment_begin: shine("1.0") }); m.defines = { ...m.defines, LEAF: 1, ...range(from, to) }; return m; };
    const wood = (from: number[] | null, to: number[] | null, key: string) => { const m = patch(new THREE.MeshLambertMaterial({ map: bark, normalMap: rough }), `wood-${key}`, head, body, tail, { map_fragment: "if (kept() < 0.5) discard; diffuseColor.rgb *= 0.8;" }); m.defines = { ...m.defines, ...range(from, to) }; return m; };
    const shadeLeaf = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: clump, alphaTest: 0.4, side: THREE.DoubleSide }), "leaf-shade", head, body, tail, soft), shadeWood = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "wood-shade", head, body, tail, {});
    shadeLeaf.defines = { LEAF: 1, DARK: 1, ...range(null, null) };
    shadeWood.defines = { DARK: 1, ...range(null, null) };
    const full = part("near"), some = part("middle"), stems = part("bark"), thick = part("thick");
    near[n] = new Bed(scene, 400, [[full, leaves(leaf, null, NEAR, "near"), null], [stems, wood(null, NEAR, "near"), null]], "seen", true);
    middle[n] = new Bed(scene, 1500, [[some, leaves(clump, NEAR, FAR, "middle"), null], [thick, wood(NEAR, FAR, "middle"), null]], "seen", true);
    shade[n] = new Bed(scene, 600, [[some, hidden(clump, 0.4), shadeLeaf], [thick, hidden(null, 0), shadeWood]], "shadow", false);
  }));
  const card = new THREE.PlaneGeometry(2, 2), more = { page: { value: page }, way: { value: way }, ball: { value: KINDS.map((k) => sizes[k].ball) } };
  const flat = patch(new THREE.MeshLambertMaterial({ alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide }), "tree-flat", flatHead, flatBody, tail, {
    map_fragment: `vec4 way4 = three3(way); diffuseColor.a = way4.b * 1.08; vec3 sheet = three3(page).rgb; float green = smoothstep(-0.004, 0.02, sheet.g - sheet.r); diffuseColor.rgb = mix(sheet * 0.8, dye(sheet), green);`,
    normal_fragment_begin: "vec2 nn = (way4.rg - 0.502) * 2.0; normal = normalize(vSide * nn.x + vUp * nn.y + vOut * sqrt(max(0.04, 1.0 - dot(nn, nn)))); nonPerturbedNormal = normal;",
    alphatest_fragment: fade,
    lights_fragment_begin: shine("0.8"),
  }, more);
  flat.defines = { ...flat.defines, FLAT: 1, ...range(FAR, null) };
  const flatShade = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.45, side: THREE.DoubleSide }), "tree-flat-shade", flatHead, flatBody, tail, { map_fragment: "diffuseColor.a = three3(way).b;" }, more);
  flatShade.defines = { FLAT: 1, CASTER: 1, ...range(null, null) };
  return { near, middle, shade, far: new Bed(scene, 14000, [[card, flat, null]], "seen", false), shadeFar: new Bed(scene, 5000, [[card, hidden(null, 0.45), flatShade]], "shadow", false) };
};

let beds: Beds | null = null, asked = false;
const close: { d: number; kind: number; rows: Float32Array; k: number; wide: number }[] = [];
const view = new THREE.Frustum(), both = new THREE.Matrix4(), ball = new THREE.Sphere();
const dreamAt = (x: number, y: number) => { const w = uni.uWave.value, d = w.z - Math.hypot(x - w.x, y - w.y); return w.w > 0.5 ? d > 0 : d < 45; };
export const forest = (scene: THREE.Scene, camera: THREE.PerspectiveCamera, groves: Iterable<Grove>, shadow: { x: number; y: number; r: number }) => {
  if (!asked) { asked = true; build(scene).then((b) => { beds = b; }, (e) => { console.error("no trees", e); }); }
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const all = [...groves];
  underfoot(scene, view, all.map((g) => g.low));
  if (!beds) return;
  const { near, middle, far, shade, shadeFar } = beds, eye = uni.uMe.value, sizes = KINDS.map((k) => shapes.get(k)!), low = eye.z;
  for (const b of [...near, ...middle, ...shade, far, shadeFar]) b.count = 0;
  close.length = 0;
  for (const g of all) {
    ball.center.set(g.x, g.z + 8, -g.y);
    ball.radius = 112;
    const seen = view.intersectsSphere(ball), dark = Math.hypot(g.x - shadow.x, g.y - shadow.y) < shadow.r + 100;
    if (!seen && !dark) continue;
    const { rows, type } = g;
    for (let k = 0; k < g.count; k += 1) {
      const s = k * ROW, x = rows[s], y = rows[s + 1], high = rows[s + 3];
      if (rows[s + 6] % 2 === 1 && !dreamAt(x, y)) continue;
      const kind = type[k], d = Math.hypot(x - eye.x, y - eye.y, rows[s + 2] + high * 0.5 - low), wide = Math.min(high * 1.3, Math.max(high / 1.3, rows[s + 4] / sizes[kind].wide));
      if (seen) {
        ball.center.set(x, rows[s + 2] + high * 0.5, -y);
        ball.radius = high * 0.95;
        if (view.intersectsSphere(ball)) {
          if (d < NEAR[2]) close.push({ d, kind, rows, k, wide });
          if (d > NEAR[0] && d < FAR[2]) middle[kind].add(rows, k, wide);
          if (d > FAR[0]) far.add(rows, k, wide);
        }
      }
      if (dark && Math.hypot(x - shadow.x, y - shadow.y) < shadow.r + 14) { if (d < CAST) shade[kind].add(rows, k, wide); else shadeFar.add(rows, k, wide); }
    }
  }
  for (const c of close.sort((a, b) => a.d - b.d)) near[c.kind].add(c.rows, c.k, c.wide);
  for (const b of [...near, ...middle, ...shade, far, shadeFar]) b.close();
};
