import * as THREE from "three";
import { patch } from "../core/core";
import { type Course, track } from "./course.ts";

const ACROSS = 10,
  vary = "varying vec2 vOn; varying vec2 vAt; varying float vHalf;",
  uFlood = { value: 0 };
/** 1 while the floodlights burn. */
const material = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.2 }),
  "icecross",
  `attribute vec3 on1; ${vary}`,
  "vOn = on1.xy; vHalf = on1.z; vAt = vec2(position.x, -position.z);",
  `${vary} uniform float uFlood;`,
  {
    color_fragment: `
vec2 p = vOn; float px = max(fwidth(p.x), fwidth(p.y)) + 0.004, near = 1.0 - smoothstep(0.02, 0.09, px), cloud = fbm(vAt * 0.35), cuts = 0.0, rim = abs(p.x) - vHalf;
for (int k = 0; k < 3; k++) { float a = (float(k) - 1.0) * 0.16 + 0.10 * noise2(vAt * 0.11 + float(k) * 7.0); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; cuts = max(cuts, smoothstep(0.78, 0.93, noise2(vec2(q.x * 22.0, q.y * 0.42) + float(k) * 19.0)) * smoothstep(0.35, 0.65, noise2(vAt * 0.6 + float(k) * 5.0))); }
vec3 c = mix(vec3(0.46, 0.60, 0.70), vec3(0.68, 0.78, 0.84), cloud); c = mix(c, vec3(0.88, 0.92, 0.95), 0.6 * cuts * near);
float dust = smoothstep(0.50, 0.74, fbm(vAt * 0.8 + 13.0) + 0.26 * smoothstep(-1.5, -0.1, rim)); c = mix(c, vec3(0.80, 0.85, 0.92), dust * 0.8);
float snowy = smoothstep(FINISH + 14.0, FINISH + 26.0, p.y + 3.0 * fbm(vAt * 0.5)); c = mix(c, vec3(0.80, 0.85, 0.92) * (0.9 + 0.12 * cloud), snowy * 0.92);
float line = 1.0 - smoothstep(0.09, 0.09 + px, abs(p.y - GATE)); c = mix(c, vec3(0.10, 0.24, 0.15), line * 0.8);
vec2 q = vec2(floor((p.x + 20.0) / 0.5), floor((p.y - FINISH) / 0.5)); float check = mod(q.x + q.y, 2.0), band = step(0.0, p.y - FINISH) * step(p.y - FINISH, 1.0); c = mix(c, mix(vec3(0.80), vec3(0.09, 0.10, 0.11), check), band * 0.85);
diffuseColor.rgb = c; ploughed = 1.0; float lamp = mod(p.y, 16.2) - 8.1, lit = exp(-lamp * lamp / 34.0);`
      .replaceAll("FINISH", track.plan.finish.toFixed(1))
      .replaceAll("GATE", track.plan.gate.toFixed(1)),
    emissivemap_fragment:
      "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * uNight * (0.07 + uFlood * (0.24 + 0.85 * lit));",
    roughnessmap_fragment: "roughnessFactor = mix(0.13, 0.8, max(max(dust * 0.9, snowy), cuts * 0.5 * near));",
  },
  { uFlood },
);
/** The ice from the start to the end, with its bumps and banks. */
export const ice = (c: Course, from: number): THREE.Mesh => {
  const at: number[] = [],
    up: number[] = [],
    on: number[] = [],
    index: number[] = [],
    n = new THREE.Vector3(),
    rows = Math.round((c.long - from) / 0.5);
  for (let k = 0; k <= rows; k += 1) {
    const s = from + k * 0.5,
      { half, way } = c.at(s);
    for (let q = 0; q <= ACROSS; q += 1) {
      const d = ((q / ACROSS) * 2 - 1) * (half + 0.04),
        [x, y] = c.spot(s, d),
        { along, aside } = c.slopes(s, d),
        a = Math.cos(way),
        b = Math.sin(way);
      at.push(x, c.top(s, d), -y);
      n.set(-(a * along - b * aside), 1, b * along + a * aside).normalize();
      up.push(n.x, n.y, n.z);
      on.push(d, s, half);
      if (k && q) {
        const o = at.length / 3 - 1,
          w = ACROSS + 1;
        index.push(o - w - 1, o - 1, o, o - w - 1, o, o - w);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [
    ["position", at],
    ["normal", up],
    ["on1", on],
  ] as const)
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
};
