// @ts-nocheck
import * as THREE from "three";
import { CELL, HALF, lots, patch, uni } from "./core";
import { edgesOf, sow } from "./green/trees";
export { forest } from "./green/trees";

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
export const plants = (tile, T, S, born, h0, mask, sort) => {
  const x0 = tile.i * CELL, y0 = tile.j * CELL;
  tile.trees = [];
  tile.grove = sow(T, born, x0, y0, h0, edgesOf(mask), sort);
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
export const showPlants = (tile, far) => { if (tile.low) tile.low.visible = far < 185 && uni.uWave.value.z > 1; };
