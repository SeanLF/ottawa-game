import * as THREE from "three";
import { patch } from "./core";
import type { Mark } from "./marks";

const SOFT = 0.08, KINDS = 16;
const material = patch(new THREE.MeshStandardMaterial({ roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), "mark", "attribute vec4 mark; varying vec4 vMark; varying float vDream;", "vMark = mark; vDream = dreamAt(vec2(position.x, -position.z));", "varying vec4 vMark; varying float vDream;", {
  color_fragment: `float kind = mod(floor(vMark.w + 0.5), ${KINDS}.0), say = floor((vMark.w + 0.5) / ${KINDS}.0), lat = vMark.x, s = vMark.z, w = vMark.y, px = max(fwidth(lat), 0.004), py = max(fwidth(s), 0.004);
#define IN(a, b, v, p) (smoothstep((a) - (p) * 0.5, (a) + (p) * 0.5, v) * (1.0 - smoothstep((b) - (p) * 0.5, (b) + (p) * 0.5, v)))
float ink = IN(-w, w, lat, px) * min(1.0, 2.0 * w / px);
if (kind == 2.0) { float d = fract(s / 9.0) * 9.0; ink *= mix(IN(0.0, 3.0, d, py), 0.333, smoothstep(2.0, 6.0, py)); }
if (kind == 5.0) { float d = fract(s / 1.2) * 1.2; ink *= mix(IN(0.0, 0.6, d, py), 0.5, smoothstep(0.4, 1.2, py)); }
if (kind == 6.0) ink = max(IN(-w, 0.3 - w, lat, px), IN(w - 0.3, w, lat, px));
if (kind == 7.0) {
  float left = mod(say, 2.0), through = mod(floor(say / 2.0), 2.0), right = floor(say / 4.0), stem = IN(-0.09, 0.09, lat, px) * IN(0.0, through > 0.5 ? 2.6 : 2.15, s, py), head = IN(2.5, 3.6, s, py) * (1.0 - smoothstep(-px, px, abs(lat) - 0.36 * (3.6 - s) / 1.1)) * through, out1 = 0.0;
  for (int k = 0; k < 2; k++) { float on = k == 0 ? left : right, x = k == 0 ? lat : -lat; out1 = max(out1, on * max(IN(0.0, 0.5, x, px) * IN(1.92, 2.15, s, py), IN(0.45, 0.93, x, px) * (1.0 - smoothstep(-py, py, abs(s - 2.035) - 0.42 * (0.93 - x) / 0.48)))); }
  ink = max(stem, max(head, out1));
}
float worn = 0.62 + 0.30 * noise2(vec2(lat * 6.0, s * 2.2) + vMark.w) + 0.08 * noise2(vec2(lat, s) * 26.0); ink *= worn * (1.0 - smoothstep(0.2, 0.6, vDream)) * (1.0 - 0.85 * smoothstep(0.1, 0.7, uSeason.x));
if (ink < 0.02) discard;
diffuseColor = vec4(kind == 3.0 ? vec3(0.78, 0.55, 0.12) : vec3(0.80, 0.80, 0.77), ink);`,
});
export const paint = (list: Mark[], x0: number, y0: number, height: (x: number, y: number) => number): THREE.Mesh | null => {
  const at: number[] = [], mark: number[] = [], index: number[] = [];
  for (const { kind, wide, from, say, at: line } of list) {
    const half = wide / 2 + SOFT, base = at.length / 3;
    let s = from;
    line.forEach(([x, y], k) => {
      const [ax, ay] = line[Math.max(0, k - 1)], [bx, by] = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      if (k) s += Math.hypot(x - line[k - 1][0], y - line[k - 1][1]);
      for (const side of [half, -half]) { const px = x0 + x + nx * side, py = y0 + y + ny * side; at.push(px, height(px, py) + 0.045, -py); mark.push(side, wide / 2, s, kind + say * KINDS); }
      if (k) { const o = base + k * 2; index.push(o - 2, o - 1, o, o - 1, o + 1, o); }
    });
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("mark", new THREE.Float32BufferAttribute(mark, 4));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  m.renderOrder = 3;
  return m;
};
