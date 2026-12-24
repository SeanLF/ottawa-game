import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const tinted = (g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry => {
  const own = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), count = own.getAttribute("position").count, rgb = new Float32Array(count * 3);
  for (let k = 0; k < count; k += 1) rgb.set([c.r, c.g, c.b], k * 3);
  own.deleteAttribute("uv");
  return own.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
};
export const soft = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 2, r);
