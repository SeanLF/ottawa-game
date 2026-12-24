// @ts-nocheck
import * as THREE from "three";
import { CELL, HALF, lots, patch, uni } from "./core";

const leafPicture = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 95; i += 1) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 92, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, light = 120 + r() * 120;
    g.save();
    g.translate(x, y);
    g.rotate(r() * 6.283);
    g.fillStyle = `rgb(${light},${light},${light})`;
    g.beginPath();
    g.ellipse(0, 0, 17 + r() * 9, 8 + r() * 4, 0, 0, 6.283);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const crown = (cards, size) => {
  const at = [], normal = [], uv = [], index = [], trunk = [];
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < cards; k += 1) {
    const u = 1 - 2 * (k + 0.5) / cards, a = k * 2.39996 + r(), rad = 0.62 + 0.38 * Math.cbrt(r()), ring = Math.sqrt(1 - u * u), lump = 1 + 0.18 * Math.sin(a * 3 + u * 5);
    const c = new THREE.Vector3(Math.cos(a) * ring * rad * lump, u * rad * 0.95, Math.sin(a) * ring * rad * lump), way = c.clone().normalize();
    q.setFromEuler(e.set(r() * 6.28, r() * 6.28, r() * 6.28));
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x * size, y * size, 0).applyQuaternion(q).add(c);
      at.push(v.x, v.y, v.z);
      normal.push(...way.clone().addScaledVector(v.clone().sub(c), 0.4).normalize().toArray());
      uv.push((x + 1) / 2, (y + 1) / 2);
      trunk.push(0);
    }
    const o = k * 4;
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const base = at.length / 3, sides = 7;
  for (let y = 0; y < 2; y += 1) for (let k = 0; k <= sides; k += 1) {
    const a = k / sides * 6.283;
    at.push(Math.cos(a), y, Math.sin(a));
    normal.push(Math.cos(a), 0, Math.sin(a));
    uv.push(0.5, 0.5);
    trunk.push(1);
  }
  for (let k = 0; k < sides; k += 1) index.push(base + k, base + k + sides + 1, base + k + 1, base + k + 1, base + k + sides + 1, base + k + sides + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("trunk", new THREE.Float32BufferAttribute(trunk, 1));
  g.setIndex(index);
  return g;
};
const crowns = [crown(300, 0.24), crown(90, 0.42), crown(24, 0.78)];
const leafMap = leafPicture();
const treeHead = `attribute float trunk; attribute vec4 tree; attribute vec4 kind; varying float vTrunk; varying float vTone; varying float vHigh;`;
const treeBody = `
float have = mix(1.0, dreamAt(tree.xy), step(0.5, kind.y)), t0 = clamp((uT - kind.z - distance(tree.xy, uMe.xy) * 0.0025 - 0.5) / 1.6, 0.0, 1.0); have *= 1.0 - pow(1.0 - t0, 3.0);
float R = kind.x, Ht = tree.w, clear1 = min(Ht * 0.34, 3.4), ry = (Ht - clear1) * 0.56; vTrunk = trunk; vTone = hash2(tree.xy); vHigh = position.y;
float spin = vTone * 6.283, cs = cos(spin), sn = sin(spin); vec3 pp = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs);
transformed = trunk > 0.5 ? vec3(pp.x * (0.05 + Ht * 0.014) * (1.0 - 0.45 * pp.y), pp.y * (clear1 + ry), pp.z * (0.05 + Ht * 0.014) * (1.0 - 0.45 * pp.y)) : vec3(pp.x * R, clear1 + ry * 0.92 + pp.y * ry, pp.z * R);
if (trunk < 0.5) transformed.xz += 0.05 * sin(uT * 1.3 + tree.x + position.y * 3.0) * (0.5 + position.y * 0.5);
transformed *= have; transformed += vec3(tree.x, tree.z, -tree.y);`;
const treeMaterial = patch(new THREE.MeshStandardMaterial({ map: leafMap, side: THREE.DoubleSide, alphaTest: 0.42, roughness: 0.9, envMapIntensity: 0.6, emissive: 0xffffff, emissiveIntensity: 1 }), "tree", treeHead, treeBody, "varying float vTrunk; varying float vTone; varying float vHigh;", {
  map_fragment: `float shadeL = diffuseColor.r; vec3 g0 = vTone < 0.16 ? vec3(0.34, 0.37, 0.10) : vTone < 0.72 ? vec3(0.16, 0.27, 0.07) : vTone < 0.95 ? vec3(0.12, 0.21, 0.09) : vec3(0.42, 0.20, 0.07);
diffuseColor.rgb = vTrunk > 0.5 ? vec3(0.17, 0.12, 0.085) : g0 * 1.75 * (0.5 + 1.1 * shadeL) * (0.80 + 0.30 * vHigh); if (vTrunk > 0.5) diffuseColor.a = 1.0;`,
  emissivemap_fragment: "totalEmissiveRadiance = vTrunk > 0.5 ? vec3(0.0) : diffuseColor.rgb * vec3(1.05, 1.0, 0.55) * 0.16;",
});
const treeDepth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.42, side: THREE.DoubleSide }), "treeDepth", treeHead, treeBody, "varying float vTrunk;", { map_fragment: "if (vTrunk > 0.5) diffuseColor.a = 1.0;" });

const tuft = (() => {
  const at = [], normal = [], uv = [], index = [], r = lots(5);
  for (let k = 0; k < 13; k += 1) {
    const a = k * 2.4 + r(), d = 0.12 + r() * 0.5, h = 0.35 + r() * 0.55, w = 0.16 + r() * 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d, t = a + 1.2 * r(), cx = Math.cos(t) * w, cz = Math.sin(t) * w, o = at.length / 3, lx = Math.cos(a) * 0.22, lz = Math.sin(a) * 0.22;
    for (const [px, py, pz, u, v] of [[x - cx, 0, z - cz, 0, 0], [x + cx, 0, z + cz, 1, 0], [x + cx + lx, h, z + cz + lz, 1, 1], [x - cx + lx, h, z - cz + lz, 0, 1]]) { at.push(px, py, pz); normal.push(lx, 1, lz); uv.push(u, v); }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
})();
const bladePicture = () => {
  const c = document.createElement("canvas"), g = c.getContext("2d"), r = lots(21);
  c.width = c.height = 256;
  for (let k = 0; k < 34; k += 1) {
    const x = 20 + r() * 216, tip = x + (r() - 0.5) * 110, top = r() * 90, l = 110 + r() * 130;
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.beginPath(); g.moveTo(x - 7, 256); g.quadraticCurveTo(x - 4, 140, tip, top); g.quadraticCurveTo(x + 9, 150, x + 8, 256); g.fill();
    if (k % 3 === 0) { g.fillStyle = "rgb(255,40,255)"; for (let q = 0; q < 5; q += 1) { g.beginPath(); g.ellipse(tip + Math.cos(q * 1.26) * 9, top + 14 + Math.sin(q * 1.26) * 9, 8, 6, q, 0, 6.3); g.fill(); } }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
};
const tuftMaterial = patch(new THREE.MeshStandardMaterial({ map: bladePicture(), side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.95, envMapIntensity: 0.5 }), "tuft", "attribute vec4 spot; varying float vOne; varying float vUp;", `
vOne = hash2(spot.xy); vUp = position.y; float near = 1.0 - smoothstep(60.0, 85.0, distance(spot.xy, uMe.xy)), a2 = vOne * 6.283; float sz = spot.w * near * dreamAt(spot.xy);
transformed = vec3(position.x * cos(a2) - position.z * sin(a2), position.y, position.x * sin(a2) + position.z * cos(a2)) * vec3(sz * 1.5, sz, sz * 1.5); transformed.x += position.y * position.y * 0.12 * sin(uT * 1.7 + spot.x * 0.6 + spot.y * 0.3); transformed += vec3(spot.x, spot.z - 0.04, -spot.y);`, "varying float vOne; varying float vUp;", {
  map_fragment: `float bloom = step(0.5, sampledDiffuseColor.r - sampledDiffuseColor.g); vec3 fl = vOne < 0.22 ? vec3(0.75, 0.52, 0.10) : vOne < 0.40 ? vec3(0.50, 0.20, 0.42) : vOne < 0.52 ? vec3(0.80, 0.76, 0.66) : vec3(0.22, 0.32, 0.08);
vec3 gr = mix(vec3(0.10, 0.17, 0.045), vec3(0.32, 0.38, 0.11), fract(vOne * 7.3)); diffuseColor.rgb = mix(gr * (0.45 + 1.1 * sampledDiffuseColor.g) * (0.6 + 0.7 * vUp), fl, bloom);`,
});
export const plants = (tile, T, S, born, h0) => {
  const x0 = tile.i * CELL, y0 = tile.j * CELL;
  tile.trees = [];
  if (T.length) {
    const count = T.length / 6, a = new Float32Array(count * 4), b = new Float32Array(count * 4);
    for (let k = 0; k < count; k += 1) { a.set(T.subarray(k * 6, k * 6 + 4), k * 4); b.set([T[k * 6 + 4], T[k * 6 + 5], born, 0], k * 4); }
    for (const c of crowns) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = c.index;
      Object.assign(g.attributes, c.attributes);
      g.setAttribute("tree", new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute("kind", new THREE.InstancedBufferAttribute(b, 4));
      g.instanceCount = count;
      const m = new THREE.Mesh(g, treeMaterial);
      m.customDepthMaterial = treeDepth;
      m.castShadow = m.receiveShadow = true;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + HALF, h0 + 8, -(y0 + HALF)), 110);
      m.visible = false;
      tile.trees.push(m);
      tile.group.add(m);
    }
  }
  if (S.length) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = tuft.index;
    Object.assign(g.attributes, tuft.attributes);
    g.setAttribute("spot", new THREE.InstancedBufferAttribute(S, 4));
    g.instanceCount = S.length / 4;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + HALF, h0, -(y0 + HALF)), 95);
    tile.low = new THREE.Mesh(g, tuftMaterial);
    tile.low.receiveShadow = true;
    tile.low.visible = false;
    tile.trees.push(tile.low);
    tile.group.add(tile.low);
  }
};
export const showPlants = (tile, far) => tile.trees.forEach((m, q) => { if (m === tile.low) m.visible = far < 185 && uni.uWave.value.z > 1; else { m.visible = q === (far < 130 ? 0 : far < 360 ? 1 : 2); m.castShadow = far < 300; } });
