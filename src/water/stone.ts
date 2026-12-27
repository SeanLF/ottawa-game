import * as THREE from "three";
import { patch } from "../core/core";
import { oneCopy } from "../draw/onecopy";
import type { Heap } from "./sweep";

export const HIDE = `float seen = tell.y < 0.5 ? 1.0 : tell.y < 1.5 ? dreamAt(vec2(position.x, -position.z)) : tell.y < 2.5 ? 1.0 - dreamAt(vec2(position.x, -position.z)) : tell.y > 6.5 ? step(uSeason.x, 0.3) : tell.y > 5.5 ? step(uSeason.x, 0.3) * dreamAt(vec2(position.x, -position.z)) : tell.y > 4.5 ? step(0.6, uSeason.x) : step(0.9, uSeason.x) * (tell.y > 3.5 ? 1.0 - dreamAt(vec2(position.x, -position.z)) : 1.0); if (tell.y > 0.5) transformed.y = seen < 0.02 ? -900.0 : position.y - (1.0 - seen) * 2.4;`;
const head = "attribute vec4 look; attribute vec2 tell; varying vec4 vLook; varying float vDream; varying vec2 vAt;",
  vary = "varying vec4 vLook; varying float vDream; varying vec2 vAt;";
const material = patch(
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }),
  "shore",
  head,
  `vLook = look; vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt); ${HIDE}`,
  vary,
  {
    color_fragment: `
float kind = vLook.z; vec2 at = vLook.xy; float slow = fbm(at * 0.45 + 3.0), fine = noise2(at * 9.0) * 0.6 + noise2(at * 23.0) * 0.4; vec3 c;
if (kind < 0.5) {
  float course = floor(at.y / 0.52), wide = 1.05 + 0.5 * hash2(vec2(course, 4.0)); vec2 s = vec2(at.x / wide + 0.37 * course, at.y / 0.52), f = fract(s); float w = fwidth(s.x) + 0.012, w2 = fwidth(s.y) + 0.016, one = hash2(vec2(floor(s.x), course)), blur = 1.0 - smoothstep(0.2, 0.7, w2), joint = (1.0 - box1(0.016, 0.984, f.x, w) * box1(0.03, 0.97, f.y, w2)) * blur;
  c = mix(vec3(0.34, 0.325, 0.29), vec3(0.50, 0.475, 0.41), mix(0.5, one, blur)) * (0.80 + 0.22 * slow + 0.16 * fine); c *= 1.0 - 0.6 * joint; c = mix(c, c * vec3(0.66, 0.64, 0.60), smoothstep(0.55, 0.85, noise2(vec2(at.x * 1.3, at.y * 0.12))) * 0.6);
} else if (kind < 1.5) {
  vec2 s = vec2(at.x / 1.7, at.y / 1.4); float one = hash2(vec2(floor(s.x), 7.0)), w = fwidth(s.x) + 0.004, joint = (1.0 - box1(0.008, 0.992, fract(s.x), w)) * (1.0 - smoothstep(0.1, 0.5, w)); c = mix(vec3(0.385, 0.37, 0.33), vec3(0.475, 0.455, 0.405), one) * (0.84 + 0.18 * slow + 0.12 * fine) * (1.0 - 0.55 * joint);
} else if (kind < 2.5) {
  float plank = at.y / 0.26, grain = noise2(at * vec2(1.1, 13.0)) * 0.6 + noise2(at * vec2(4.0, 40.0)) * 0.4, gap = 1.0 - box1(0.04, 0.96, fract(plank), fwidth(plank) + 0.02); c = mix(vec3(0.115, 0.095, 0.075), vec3(0.23, 0.195, 0.155), grain) * (0.8 + 0.4 * hash2(vec2(floor(plank), 2.0))) * (1.0 - 0.6 * gap);
} else if (kind < 3.5) c = vec3(0.70, 0.695, 0.665) * (0.88 + 0.1 * slow + 0.08 * fine);
else if (kind < 4.5) c = vec3(0.045, 0.05, 0.052);
else if (kind < 5.5) {
  float board = at.x / 0.19, grain = noise2(at * vec2(18.0, 1.3)) * 0.6 + noise2(at * vec2(55.0, 4.0)) * 0.4, w = fwidth(board), gap = (1.0 - box1(0.04, 0.96, fract(board), w + 0.02)) * (1.0 - smoothstep(0.3, 0.9, w)), one = hash2(vec2(floor(board), 5.0)); c = mix(vec3(0.27, 0.175, 0.105), vec3(0.46, 0.325, 0.205), grain * 0.6 + one * 0.4) * (1.0 - 0.65 * gap); c = mix(c, vec3(0.33, 0.31, 0.28) * (0.8 + 0.4 * grain), 0.35 + 0.2 * slow);
} else if (kind < 6.5) {
  float wide = 1.9; vec2 s = vec2(at.x / wide + 0.31 * floor(at.y / 0.98), at.y / 0.98); float one = hash2(floor(s)), w = fwidth(s.x) + 0.006, w2 = fwidth(s.y) + 0.006, joint = (1.0 - box1(0.012, 0.988, fract(s.x), w) * box1(0.02, 0.98, fract(s.y), w2)) * (1.0 - smoothstep(0.15, 0.6, max(w, w2)));
  c = mix(vec3(0.235, 0.205, 0.155), vec3(0.365, 0.315, 0.235), one) * (0.78 + 0.3 * slow + 0.14 * fine); c = mix(c, vec3(0.09, 0.125, 0.045), joint * 0.85); c = mix(c, vec3(0.13, 0.19, 0.055) * (0.7 + 0.6 * fine), smoothstep(0.44, 0.68, fbm(at * vec2(0.55, 0.9) + 19.0)) * 0.8);
} else if (kind > 15.5) { vec2 g = at / vec2(1.05, 1.0), f = fract(g); float w = fwidth(g.x) + 0.008, bar = 1.0 - box1(0.035, 0.965, f.x, w) * box1(0.03, 0.97, f.y, fwidth(g.y) + 0.008); c = mix(vec3(0.16, 0.125, 0.085), vec3(0.42, 0.29, 0.16), smoothstep(0.25, 0.8, noise2(at * vec2(1.7, 1.1) + 3.0)) * (1.0 - 0.45 * at.y)); c = mix(c, vec3(0.13, 0.085, 0.05), bar); ploughed = 1.0; }
else if (kind > 14.5) { c = vec3(0.80, 0.85, 0.92) * (0.84 + 0.10 * slow + 0.12 * fine); ploughed = 1.0; }
else if (kind > 13.5) { float big = fbm(at * 0.9 + 31.0), grit = noise2(at * 14.0) * 0.5 + noise2(at * 37.0) * 0.5; c = mix(vec3(0.155, 0.15, 0.135), vec3(0.33, 0.315, 0.275), big) * (0.75 + 0.45 * grit); c = mix(c, vec3(0.10, 0.15, 0.04) * (0.6 + 0.8 * grit), smoothstep(0.35, 0.75, inverseTransformDirection(normalize(vNormal), viewMatrix).y + 0.5 * (big - 0.5)) * 0.75); }
else if (kind > 12.5) { float fast = uT * 5.5, thread = noise2(vec2(at.x * 2.6, at.y * 0.16 + fast * 0.16)) * 0.6 + noise2(vec2(at.x * 8.0, at.y * 0.4 + fast * 0.4)) * 0.4; c = mix(vec3(0.24, 0.31, 0.32), vec3(0.80, 0.83, 0.82), smoothstep(0.25, 0.70, thread)); ploughed = 1.0; }
else if (kind > 11.5) c = vec3(0.72, 0.52, 0.27);
else if (kind > 10.5) c = mix(vec3(0.74, 0.70, 0.62), vec3(0.62, 0.25, 0.36), at.x) * (0.85 + 0.2 * at.y);
else if (kind > 9.5) c = mix(vec3(0.045, 0.115, 0.030), vec3(0.13, 0.215, 0.055), at.x * 0.7 + 0.3 * noise2(vAt * 5.0)) * (0.82 + 0.25 * at.y);
else if (kind > 8.5) { float band = fract(at.x / 0.44), w = fwidth(at.x / 0.44); c = mix(vec3(0.66, 0.60, 0.49), vec3(0.50, 0.20, 0.09), box1(0.0, 0.5, band, w)) * (0.9 + 0.12 * fine); }
else if (kind > 7.5) { float board = at.x / 0.16, w = fwidth(board), gap = (1.0 - box1(0.05, 0.95, fract(board), w + 0.02)) * (1.0 - smoothstep(0.3, 0.9, w)); float tone = kind - 8.0; c = (tone < 0.15 ? vec3(0.42, 0.075, 0.045) : tone < 0.25 ? vec3(0.045, 0.165, 0.235) : tone < 0.35 ? vec3(0.55, 0.33, 0.055) : vec3(0.075, 0.20, 0.12)) * (0.85 + 0.2 * noise2(at * vec2(18.0, 1.3))) * (1.0 - 0.6 * gap); }
else c = mix(mix(vec3(0.085, 0.13, 0.035), vec3(0.18, 0.235, 0.07), fbm(vAt * 0.7)), vec3(0.105, 0.085, 0.055), smoothstep(0.52, 0.8, fbm(vAt * 1.6 + 5.0)) * 0.7) * (0.6 + 0.7 * fine);
if (kind < 1.5) { c = mix(c, c * vec3(0.80, 0.74, 0.62), vDream); float moss = smoothstep(0.50, 0.75, fbm(at * vec2(0.5, 0.8) + 7.0) + vDream * 0.20 - 0.06); c = mix(c, vec3(0.105, 0.16, 0.05) * (0.65 + 0.7 * fine), moss * (0.12 + 0.68 * vDream)); }
float high = vLook.w + 0.10 * (noise2(vec2(at.x * 1.3, 1.0)) - 0.5); if (kind < 0.5 || (kind > 1.5 && kind < 2.5) || (kind > 5.5 && kind < 7.5) || kind > 13.5 && kind < 14.5) { c *= mix(0.40, 1.0, smoothstep(0.02, 0.32, high)); c = mix(c, vec3(0.055, 0.075, 0.035), 0.55 * (1.0 - smoothstep(-0.05, 0.22, high))); }
if (abs(vNormal.y) < 0.6 || kind > 6.5 && kind < 7.5) ploughed = max(ploughed, 0.0); diffuseColor.rgb = c;`,
    emissivemap_fragment:
      "if (vLook.z > 15.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.44) * (0.25 + 4.2 * uNight); if (vLook.z > 11.5 && vLook.z < 12.5) totalEmissiveRadiance += vec3(1.0, 0.56, 0.22) * (0.05 + 2.6 * uNight);",
    roughnessmap_fragment:
      "roughnessFactor = kind > 15.5 ? 0.12 : kind > 2.5 && kind < 4.5 ? 0.55 : mix(0.35, 0.92, smoothstep(0.0, 0.25, vLook.w));",
  },
);
const depth = patch(
  new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }),
  "shore-shade",
  "attribute vec2 tell;",
  HIDE,
  "",
  {},
);
export const built = (h: Heap) => {
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [
    ["position", h.at, 3],
    ["normal", h.up, 3],
    ["look", h.look, 4],
    ["tell", h.tell, 2],
  ] as const)
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(h.index);
  const m = new THREE.Mesh(oneCopy(g), material);
  m.customDepthMaterial = depth;
  m.castShadow = m.receiveShadow = true;
  return m;
};
