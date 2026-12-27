import * as THREE from "three";
import { patch } from "../core/core";
import type { Run } from "./shore";
import rules from "./shore.json" with { type: "json" };
import { shallows, STRIDE } from "./shallows";
import { TINT } from "./tint";

export const RIVER = 0,
  CANAL = 1,
  LOCK = 2,
  POND = 3;
const vary = "varying vec4 vRest; varying vec4 vBank; varying vec2 vAt; varying float vDream;";
const banks = `
struct Seen { vec3 rgb; float hid; };
Seen bankIn(vec2 p, vec3 ray, vec2 way, vec2 reach, float wall, float sort, float dream) {
  vec2 side = vec2(-way.y, way.x), flat2 = vec2(ray.x, -ray.z); float rn = dot(flat2, side), far = rn > 0.0 ? reach.x : reach.y, t = far / max(abs(rn), 0.02), y = t * max(ray.y, 0.0), a = dot(p + flat2 * t, way) + (rn > 0.0 ? 0.0 : 311.0), wide = sort > 0.5 && sort < 2.5 ? 1.0 : 0.0;
  float tall = mix(3.0, mix(4.5, 6.5, dream), wide) + 9.0 * noise2(vec2(a * 0.055, 3.0)) * mix(0.6, 0.8 + 0.5 * dream, wide) + 2.6 * noise2(vec2(a * 0.31, 9.0)), soft = 0.5 + t * 0.03, crown = 1.0 - smoothstep(tall - soft * 2.0, tall + soft, y), thin = 1.0 - 0.62 * uSeason.w * step(uSeason.x + uSeason.y, 1.7);
  float gap = smoothstep(mix(-0.1, 0.12, wide), mix(1.0, 0.75, wide), noise2(vec2(a * 0.09, 17.0)) + 0.25 * dream + 0.06 * noise2(vec2(a * 0.6, y * 0.5))), leafy = crown * gap * thin, low1 = 1.0 - smoothstep(wall - 0.05, wall + 0.08, y);
  vec3 leaf = mix(vec3(0.055, 0.092, 0.026), vec3(0.135, 0.190, 0.055), noise2(vec2(a * 0.7, y * 0.9))); leaf = mix(leaf, mix(vec3(0.24, 0.085, 0.02), vec3(0.26, 0.17, 0.03), noise2(vec2(a * 0.13, 5.0))), 0.75 * uSeason.y); leaf = mix(leaf, vec3(0.13, 0.12, 0.115), 0.8 * uSeason.w);
  vec3 stone = mix(vec3(0.20, 0.19, 0.16), vec3(0.28, 0.265, 0.225), noise2(vec2(a * 0.9, floor(y / 0.52)))); stone = mix(stone, vec3(0.09, 0.13, 0.05), 0.55 * dream);
  return Seen(mix(leaf, stone, low1), max(leafy, low1) * mix(0.6, 0.9, wide) * (1.0 - smoothstep(mix(12.0, 420.0, wide), mix(90.0, 900.0, wide), t)));
}
vec3 lampsIn(vec2 p, vec3 ray, vec2 way, vec2 reach) {
  vec2 side = vec2(-way.y, way.x), flat2 = vec2(ray.x, -ray.z); float rn = dot(flat2, side), far = (rn > 0.0 ? reach.x : reach.y) + 3.0, t = far / max(abs(rn), 0.02), y = t * max(ray.y, 0.0), a = dot(p + flat2 * t, way) + (rn > 0.0 ? 0.0 : 13.0), x = (fract(a / 27.0) - 0.5) * 27.0, one = hash2(vec2(floor(a / 27.0), rn > 0.0 ? 1.0 : 2.0)), wide = 0.35 + t * 0.012;
  return vec3(1.0, 0.62, 0.28) * step(0.15, one) * exp(-x * x / (wide * wide)) * exp(-(y - 4.2) * (y - 4.2) / (2.2 + t * 0.10)) * (1.0 - smoothstep(110.0, 260.0, t));
}`;
const colour = `
float dream = vDream, code = floor(vRest.y + 0.5), under = floor(code / 4.0 + 0.01), sort = code - under * 4.0, narrow = step(0.5, sort) * step(sort, 2.5), ice = smoothstep(0.35, 0.75, uSeason.x), far = vRest.x, wob = noise2(vAt * 0.35) - 0.5; vec2 way = normalize(vRest.zw + 1e-5);
float breeze = mix(1.0, 0.42, narrow) * (1.0 - 0.35 * step(1.5, sort)) * (1.0 - ice), gust = 0.45 + 0.9 * smoothstep(0.30, 0.75, noise2(vAt * 0.022 + uT * vec2(0.05, 0.035))); float away = distance(vAt, uMe.xy);
vec2 w1 = vAt * vec2(0.62, 0.80) + uT * vec2(0.34, 0.22), w2 = vAt * vec2(1.9, 1.5) + uT * vec2(-0.30, 0.62); vec3 q0 = vec3(noise2(w1), noise2(w1 + vec2(0.4, 0.0)), noise2(w1 + vec2(0.0, 0.4))), q1 = vec3(noise2(w2), noise2(w2 + vec2(0.4, 0.0)), noise2(w2 + vec2(0.0, 0.4)));
vec2 lean = ((q0.yz - q0.x) * 0.085 + (q1.yz - q1.x) * 0.075 / (1.0 + away * 0.03)) * breeze * gust / (1.0 + away * 0.004);
float shoal = 1.0 - smoothstep(0.0, mix(3.4, 1.4, narrow), far + wob * 1.2); vec3 murk = mix(murky(dream), mix(vec3(0.037, 0.062, 0.045), vec3(0.046, 0.078, 0.056), dream), narrow), bed = mix(vec3(0.115, 0.095, 0.060), vec3(0.075, 0.080, 0.040), narrow);
float pool1 = step(2.5, sort); murk = mix(murk, mix(vec3(0.075, 0.135, 0.125), vec3(0.095, 0.155, 0.135), noise2(vAt * 0.12)), pool1); bed = mix(bed, vec3(0.220, 0.225, 0.170), pool1);
diffuseColor.rgb = mix(murk * ruffled(vAt, 1.0), bed, shoal * mix(0.85, 0.45, narrow));
if (under > 0.5) {
  float out1 = far + (lean.x + lean.y) * 1.6, stony = step(under, 1.5), tread = floor(out1), deep1 = mix(0.10 + out1 * 0.42, 0.24 + 0.34 * tread, stony), web = noise2(vAt * 5.2 + lean * 9.0 + uT * 0.16) - noise2(vAt * 5.7 - uT * 0.13 + 7.0);
  vec3 low = mix(mix(vec3(0.115, 0.100, 0.055), vec3(0.075, 0.095, 0.035), noise2(vAt * 1.7)), mix(vec3(0.300, 0.290, 0.215), vec3(0.150, 0.205, 0.075), smoothstep(0.35, 0.7, fbm(vAt * 1.4 + lean))), stony);
  low *= 1.0 - 0.45 * stony * (1.0 - smoothstep(0.0, 0.10, out1 - tread)) * step(0.5, tread); low *= 0.92 + 0.26 * (1.0 - smoothstep(0.0, 0.34, abs(web))) * (1.0 - uNight) / (1.0 + away * 0.06);
  diffuseColor.rgb = mix(diffuseColor.rgb, low, exp(-deep1 * 1.9) * (1.0 - smoothstep(1.7, 2.5, far)));
}
ploughed = 1.0;
if (ice > 0.0) {
  float edge = far + (fbm(vAt * 0.4) - 0.5) * 2.2, path = narrow * step(sort, 1.5), basin = narrow - path, drift = drifted(vAt, 1.0), swept = min(vBank.x, vBank.y) - 2.7 - 1.0 * (noise2(vAt * 0.31 + 3.0) - 0.5) - 0.45 * (noise2(vAt * 1.4) - 0.5) - 0.25 * (noise2(vAt * 5.0) - 0.5), blown = 0.30 * smoothstep(0.66, 0.90, noise2(vec2(vBank.x * 2.3, 3.0))) * smoothstep(0.42, 0.72, noise2(vAt * 0.09 + 9.0)) * (0.55 + 0.45 * noise2(vAt * 7.0)), snowy = mix(snowed(drift) / 0.97, max(1.0 - smoothstep(-0.12, 0.22, swept), blown), path); snowy = mix(snowy, max(0.9 * (1.0 - smoothstep(0.2, 1.5, edge)), 0.8 * smoothstep(0.50, 0.66, fbm(vAt * 0.21 + 5.0))), basin);
  float cut1 = 0.0, crack = 0.0; for (int k = 0; k < 3; k += 1) { float a1 = float(k) * 0.9 - 0.7; vec2 q = vec2(dot(vAt, way), dot(vAt, vec2(-way.y, way.x))) * mat2(cos(a1 * 0.35), -sin(a1 * 0.35), sin(a1 * 0.35), cos(a1 * 0.35)); q.y += 0.6 * sin(q.x * 0.11 + float(k)); float fw = fwidth(q.y * 2.3); cut1 = max(cut1, (1.0 - smoothstep(0.012, 0.035 + fw, abs(fract(q.y * 2.3) - 0.5))) * step(0.55, noise2(vec2(q.x * 0.16, floor(q.y * 2.3) + float(k) * 9.0))) / (1.0 + fw * 9.0)); }
  float v1 = fbm(vAt * 0.17 + 40.0); crack = 1.0 - smoothstep(0.003, 0.010 + fwidth(v1), abs(v1 - 0.5));
  vec3 slab = iced(vAt, 1.0); slab = mix(slab, vec3(0.62, 0.67, 0.70), 0.35 * cut1 * path + 0.28 * crack + 0.20 * noise2(vAt * 3.0) * path); diffuseColor.rgb = mix(diffuseColor.rgb, slab, ice); ploughed = 1.0 - ice * snowy * 0.97;
}`;
const mirror = `
if (uSeason.x < 0.75) {
  vec3 up1 = inverseTransformDirection(normal, viewMatrix), see = normalize(vec3(vAt.x, vBank.w, -vAt.y) - cameraPosition), ray1 = reflect(see, up1); ray1.y = abs(ray1.y); float face1 = clamp(dot(-see, up1), 0.0, 1.0), fres = (0.02 + 0.98 * pow(1.0 - face1, 5.0)) * (1.0 - ice);
  Seen b1 = bankIn(vAt, ray1, way, vBank.xy, vBank.z, sort, dream); float lit = dot(hemisphereLights[0].skyColor, vec3(0.33)) * 0.55 + dot(directLight.color, vec3(0.33)) * 0.16;
  reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular * 1.15, b1.rgb * lit * fres * 1.5, b1.hid * (1.0 - ice)); reflectedLight.directSpecular *= 1.0 - 0.8 * b1.hid;
  if (uNight > 0.05) reflectedLight.indirectSpecular += lampsIn(vAt, ray1, way, vBank.xy) * uNight * (0.25 + fres * 2.2) * 0.55 * (1.0 - ice) * mix(0.6, 1.0, narrow);
} else reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, hemisphereLights[0].skyColor * 0.3);`;
const material = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.06, color: 0xffffff }),
  "water",
  "attribute vec4 rest; attribute vec4 bank; varying vec4 vRest; varying vec4 vBank; varying vec2 vAt; varying float vDream;",
  `vRest = rest; vBank = bank; vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt); transformed.y -= step(3.5, rest.y) * (1.0 - vDream) * 0.5; if (rest.y > 1.5 && rest.y < 2.5) transformed.y -= smoothstep(0.35, 0.75, uSeason.x) * ${rules.gate.winter.toFixed(2)};`,
  `${vary} ${TINT} ${banks}`,
  {
    color_fragment: colour,
    roughnessmap_fragment: "roughnessFactor = mix(mix(0.05, 0.13, smoothstep(40.0, 400.0, away)), 0.30, ice);",
    normal_fragment_maps:
      "normal = normalize(normal - (viewMatrix * vec4(lean.x, 0.0, -lean.y, 0.0)).xyz * step(uSeason.x, 0.75));",
    lights_fragment_end: mirror,
  },
);
export const surface = (pond: Float32Array, faces: Float32Array, runs: Run[]): THREE.Mesh => {
  const [rows, index] = shallows(pond, faces, runs);
  const n = rows.length / STRIDE,
    at = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    rest = new Float32Array(n * 4),
    bank = new Float32Array(n * 4);
  for (let k = 0; k < n; k += 1) {
    const [x, y, z, far, sort, turn, left, right, wall] = rows.subarray(k * STRIDE, k * STRIDE + STRIDE);
    at.set([x, z, -y], k * 3);
    up[k * 3 + 1] = 1;
    rest.set([far, sort, Math.cos(turn), Math.sin(turn)], k * 4);
    bank.set([left, right, wall, z], k * 4);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [
    ["position", at, 3],
    ["normal", up, 3],
    ["rest", rest, 4],
    ["bank", bank, 4],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(list, size));
  g.setIndex(Array.from(index));
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
};
