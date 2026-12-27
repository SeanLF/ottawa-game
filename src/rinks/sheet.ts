import * as THREE from "three";
import { patch } from "../core/core";
import { HIDE } from "../water/stone";
import type { Frame, Loop } from "./turn";

const vary = "varying vec2 vOn; varying vec2 vAt; varying vec4 vRink;";
const material = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.2 }),
  "rink",
  `attribute vec2 tell; attribute vec2 on1; attribute vec4 rink; ${vary}`,
  `vOn = on1; vRink = rink; vAt = vec2(position.x, -position.z); ${HIDE}`,
  vary,
  {
    color_fragment: `
vec2 p = vOn, half1 = vRink.xy; float px = max(fwidth(p.x), fwidth(p.y)) + 0.004, near = 1.0 - smoothstep(0.02, 0.09, px), cloud = fbm(vAt * 0.35), scratch = 0.0;
for (int k = 0; k < 3; k++) { float a = 0.5 + float(k) * 1.13 + 0.8 * noise2(vAt * 0.11 + float(k) * 7.0); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * vAt; scratch = max(scratch, smoothstep(0.80, 0.93, noise2(vec2(q.x * 0.55, q.y * 24.0) + float(k) * 19.0)) * smoothstep(0.35, 0.65, noise2(vAt * 0.6 + float(k) * 5.0))); }
vec3 c = mix(vec3(0.50, 0.62, 0.70), vec3(0.70, 0.79, 0.84), cloud); c = mix(c, vec3(0.86, 0.90, 0.94), 0.55 * scratch * near); float rim = max(abs(p.x) - half1.x, abs(p.y) - half1.y);
float dust = smoothstep(0.52, 0.74, fbm(vAt * 0.8 + 13.0) + 0.22 * smoothstep(-2.4, -0.3, rim)); c = mix(c, vec3(0.80, 0.85, 0.92), dust * 0.75);
if (vRink.z > 0.5) {
  float u = abs(p.x), blue = half1.x / 3.0, goal = half1.x - 3.2, r = min(3.0, half1.y * 0.36), mid = 1.0 - smoothstep(0.13, 0.13 + px, u), blues = 1.0 - smoothstep(0.13, 0.13 + px, abs(u - blue)), goals = 1.0 - smoothstep(0.03, 0.03 + px, abs(u - goal)), ring1 = 1.0 - smoothstep(0.03, 0.03 + px, abs(length(p) - r)), worn = 0.62 * (1.0 - 0.6 * dust) * (0.75 + 0.25 * cloud);
  c = mix(c, vec3(0.50, 0.07, 0.06), max(mid, goals) * worn); c = mix(c, vec3(0.06, 0.14, 0.42), max(blues, ring1 * 0.8) * worn);
}
diffuseColor.rgb = c; ploughed = 1.0; float lit = 0.0; if (vRink.w > 0.5) { for (int k = 0; k < 6; k++) { vec2 lamp = vec2((float(k - 3 * (k / 3)) - 1.0) * half1.x * 0.66, k < 3 ? half1.y : -half1.y); vec2 d = p - lamp; lit += exp(-dot(d, d) / 42.0); } }`,
    emissivemap_fragment:
      "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.36) * uNight * (0.10 + 1.15 * min(lit, 1.3));",
    roughnessmap_fragment: "roughnessFactor = mix(0.16, 0.75, max(dust * 0.9, scratch * 0.5 * near));",
  },
);
export const sheet = (
  loop: Loop,
  frame: Frame,
  level: number,
  lines: boolean,
  light: boolean,
  show: number,
): THREE.Mesh => {
  const g = new THREE.BufferGeometry(),
    c = Math.cos(frame.turn),
    s = Math.sin(frame.turn),
    { at, mid } = loop,
    order: number[] = [];
  for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(
    at.map(([x, y]) => new THREE.Vector2(x, y)),
    [],
  )) {
    const [p, q, r] = [at[a], at[b], at[d]],
      area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    order.push(...(area > 0 ? [a, b, d] : [a, d, b]));
  }
  const put = (name: string, size: number, each: (p: [number, number]) => number[]) => {
    g.setAttribute(name, new THREE.Float32BufferAttribute(at.flatMap(each), size));
  };
  put("position", 3, ([x, y]) => [x, level, -y]);
  put("normal", 3, () => [0, 1, 0]);
  put("on1", 2, ([x, y]) => [(x - mid[0]) * c + (y - mid[1]) * s, (y - mid[1]) * c - (x - mid[0]) * s]);
  put("rink", 4, () => [frame.long / 2, frame.wide / 2, lines ? 1 : 0, light ? 1 : 0]);
  put("tell", 2, () => [-9, show]);
  g.setIndex(order);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
};
