import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CELL, HALF, patch, uni } from "./core";
import { slush } from "./slush";

interface Tile { i: number; j: number; group: THREE.Group; street?: { near: THREE.Object3D[]; far: THREE.Object3D[]; paths?: THREE.Mesh; pools?: THREE.Mesh } }
type Height = (x: number, y: number) => number;
const PIECE = ["lamp_street", "bench", "hoop", "bin", "bollard", "bollard", "fountain", "stop", "bollard", "", "bollard", "bench"];
const SKIP = new Set([4, 5, 8, 9]), NEAR = 70, FAR = 330;
export const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const glow = new Set(["sheet", "glow"]);
export const fuse = (scene: THREE.Object3D) => {
  const parts: THREE.BufferGeometry[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const from = o.geometry as THREE.BufferGeometry, m = o.material as THREE.MeshStandardMaterial, n = from.attributes.position.count, at = new Float32Array(n * 3), up = new Float32Array(n * 3), tone = new Float32Array(n * 3), v = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), light = glow.has(m.name) ? 1.6 : 1;
    for (let k = 0; k < n; k += 1) {
      v.fromBufferAttribute(from.attributes.position, k).applyMatrix4(o.matrixWorld).toArray(at, k * 3);
      v.fromBufferAttribute(from.attributes.normal, k).applyMatrix3(turn).normalize().toArray(up, k * 3);
      const c = from.attributes.color;
      tone.set([m.color.r * (c?.getX(k) ?? 1) * light, m.color.g * (c?.getY(k) ?? 1) * light, m.color.b * (c?.getZ(k) ?? 1) * light], k * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    g.setAttribute("color", new THREE.BufferAttribute(tone, 3));
    g.setIndex(from.index);
    parts.push(g);
  });
  return mergeGeometries(parts);
};
const melt = async (url: string) => fuse((await loader.loadAsync(url)).scene);
const kit = new Map<string, Promise<[THREE.BufferGeometry, THREE.BufferGeometry]>>();
const piece = (name: string) => {
  const had = kit.get(name);
  if (had) return had;
  const made = Promise.all([melt(`/models/kit/${name}-near.glb`), melt(`/models/kit/${name}-far.glb`)]);
  kit.set(name, made);
  return made;
};
export const paint = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), "piece", "", "", "", { emissivemap_fragment: "totalEmissiveRadiance += vColor.rgb * step(0.55, min(vColor.r, min(vColor.g, vColor.b))) * vec3(2.6, 1.7, 0.85) * uNight;" });
const pool = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, uniforms: { uNight: uni.uNight }, vertexShader: "varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uNight; varying vec2 p; void main() { float r = 1.0 - min(1.0, length(p) * 2.0); gl_FragColor = vec4(vec3(1.0, 0.63, 0.30) * r * r * 0.46 * uNight, 1.0); }" }), disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const laneMaterial = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), "lane", "attribute vec4 way; varying vec4 vWay; varying vec2 vAt; varying float vDream;", "vWay = way; vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt);", `varying vec4 vWay; varying vec2 vAt; varying float vDream; float glaze = 0.9;${slush}`, {
  color_fragment: `float side = abs(vWay.x) * vWay.y, lat = vWay.x * vWay.y, soft = fwidth(side) + 0.004, rim = vWay.y - side, along = vWay.z, own = mod(vWay.w + 0.01, 2.0) > 0.9 ? 1.0 : 0.0, cross = smoothstep(1.6, 2.4, vWay.w + 0.5 - own);
float edge = 1.0 - smoothstep(0.10, 0.10 + soft, rim), kerb = own * (1.0 - cross) * (1.0 - smoothstep(0.20, 0.20 + soft, rim)), dash = own * step(fract(along / 3.0), 0.36) * (1.0 - smoothstep(0.05, 0.05 + soft, side)), blocks = cross * step(fract(along / 0.9), 0.5) * (1.0 - smoothstep(0.22, 0.22 + soft, rim));
vec2 sign = vec2(own > 0.5 ? abs(lat) - vWay.y * 0.5 : lat, mod(along, 36.0) - 18.0) * (own > 0.5 && lat < 0.0 ? vec2(1.0, -1.0) : vec2(1.0)); vec2 wheel = vec2(abs(sign.x) - 0.27, sign.y * 0.55); float w1 = abs(length(wheel) - 0.17), frameA = abs(sign.y * 0.55 - 0.02 - (0.24 - abs(sign.x) * 1.0) * 0.8), bike = max(1.0 - smoothstep(0.03, 0.03 + soft, w1), step(abs(sign.x), 0.27) * (1.0 - smoothstep(0.03, 0.03 + soft, frameA)));
vec2 tip = vec2(abs(sign.x), sign.y - 1.5); float arrow = step(abs(tip.y + tip.x * 0.8), 0.13) * step(tip.x, 0.42); float marks = max(bike * step(abs(sign.y), 0.9), arrow) * (1.0 - cross);
vec3 tarry = vec3(0.215, 0.21, 0.205) * (0.86 + 0.26 * noise2(vec2(lat * 5.0, along * 5.0))), now = mix(tarry, vec3(0.20, 0.45, 0.27) * (0.88 + 0.24 * noise2(vec2(lat * 7.0, along * 7.0))), cross);
now = mix(now, vec3(0.74, 0.52, 0.10), dash); now = mix(now, vec3(0.78), max(max(marks, blocks), (1.0 - own) * edge * (1.0 - cross))); now = mix(now, vec3(0.50, 0.49, 0.46), kerb);
vec2 b = vec2(vWay.x * vWay.y, along) * vec2(8.0, 4.0); b.y += 0.5 * mod(floor(b.x), 2.0); vec2 bf = fract(b); float fine = 1.0 - smoothstep(0.2, 0.7, fwidth(b.x)), joint = 1.0 - step(0.06, bf.x) * step(0.05, bf.y);
vec3 later = mix(vec3(0.44, 0.19, 0.11), vec3(0.56, 0.27, 0.16), hash2(floor(b))) * (1.0 - 0.45 * joint * fine); later = mix(later, vec3(0.74, 0.66, 0.52), max(edge, max(dash, marks)) * 0.8);
diffuseColor.rgb = mix(now, later, smoothstep(0.2, 0.8, vDream)); if (uSeason.x > 0.004) { Ice ice = iceOn(vAt, tarry, own > 0.5 ? rim + 0.9 : 3.0); float icy = (1.0 - vDream) * smoothstep(0.1, 0.7, uSeason.x); diffuseColor.rgb = mix(diffuseColor.rgb, mix(ice.rgb, now, 0.22), icy); glaze = mix(glaze, ice.rough, icy); ploughed = max(icy, vDream * (0.8 - 0.3 * noise2(vec2(lat * 1.5, along * 0.4)))); }`,
  roughnessmap_fragment: "roughnessFactor = glaze;",
});
export const street = (tile: Tile, things: Float32Array, paths: Float32Array, height: Height) => {
  const near: THREE.Object3D[] = [], far: THREE.Object3D[] = [], heap = new Map<string, number[][]>();
  tile.street = { near, far };
  for (let k = 0; k < things.length; k += 7) {
    const row = [...things.subarray(k, k + 7)], kind = row[3];
    if (SKIP.has(kind) || !PIECE[kind]) continue;
    const many = kind === 2 ? Math.min(6, Math.max(1, Math.ceil(row[5] / 2) || 2)) : 1;
    for (let q = 0; q < many; q += 1) {
      const slide = (q - (many - 1) / 2) * 0.95, one = [row[0] - Math.sin(row[4]) * slide, row[1] + Math.cos(row[4]) * slide, row[2], row[4], row[6]];
      heap.set(PIECE[kind], [...(heap.get(PIECE[kind]) ?? []), one]);
    }
  }
  const lamps = heap.get("lamp_street");
  if (lamps) {
    const m = new THREE.InstancedMesh(disc, pool, lamps.length), at = new THREE.Object3D();
    lamps.forEach(([x, y, z], k) => { at.position.set(x, z + 0.09, -y); at.scale.set(17, 1, 17); at.updateMatrix(); m.setMatrixAt(k, at.matrix); });
    m.visible = false;
    m.renderOrder = 12;
    m.computeBoundingSphere();
    tile.street.pools = m;
    tile.group.add(m);
  }
  for (const [name, rows] of heap) piece(name).then((shapes) => shapes.forEach((shape, level) => {
    const m = new THREE.InstancedMesh(shape, paint, rows.length), at = new THREE.Object3D();
    rows.forEach(([x, y, z, turn], k) => {
      at.position.set(x, z - 0.02, -y);
      at.rotation.y = name === "lamp_street" ? turn : name === "hoop" ? turn : turn + Math.PI / 2;
      at.scale.setScalar(name === "lamp_street" ? 1.45 : 1);
      at.scale.y = name === "lamp_street" ? 1.7 : 1;
      at.updateMatrix();
      m.setMatrixAt(k, at.matrix);
    });
    m.castShadow = level === 0;
    m.receiveShadow = true;
    m.visible = false;
    m.computeBoundingSphere();
    (level ? far : near).push(m);
    tile.group.add(m);
  }), (e) => { console.warn("no piece", name, String(e)); });
  if (!paths.length) return;
  const at: number[] = [], way: number[] = [], index: number[] = [];
  for (let k = 0; k < paths.length; k += 10) {
    const [ax, ay, bx, by, w, kind, s0, s1, z0, z1] = paths.subarray(k, k + 10), l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * w / 2, ny = (bx - ax) / l * w / 2, o = at.length / 3;
    for (const [x, y, side, s, z] of [[ax - nx, ay - ny, -1, s0, z0], [bx - nx, by - ny, -1, s1, z1], [bx + nx, by + ny, 1, s1, z1], [ax + nx, ay + ny, 1, s0, z0]]) { at.push(x, (Number.isNaN(z) ? height(x, y) : z + 0.06) + 0.05, -y); way.push(side, w / 2, s, kind); }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("way", new THREE.Float32BufferAttribute(way, 4));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  const m = new THREE.Mesh(g, laneMaterial);
  m.receiveShadow = true;
  m.renderOrder = 3;
  tile.street.paths = m;
  tile.group.add(m);
};
export const showStreet = (tile: Tile, x: number, y: number) => {
  if (!tile.street) return;
  const away = Math.hypot(tile.i * CELL + HALF - x, tile.j * CELL + HALF - y);
  if (tile.street.pools) tile.street.pools.visible = uni.uNight.value > 0.03 && away < 420;
  for (const m of tile.street.near) m.visible = away < NEAR + HALF;
  for (const m of tile.street.far) m.visible = away >= NEAR + HALF && away < FAR;
};
