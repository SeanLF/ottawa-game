import * as THREE from "three";
import { sheets } from "./sheets";

const GRAIN = 512;
const plain = new THREE.DataArrayTexture(new Uint8Array(8).fill(128), 1, 1, 2);
plain.needsUpdate = true;
export const lawn: { grain: THREE.IUniform<THREE.DataArrayTexture> } = { grain: { value: plain } };
export const sow = async () => {
  lawn.grain.value = await sheets(
    { size: GRAIN, pages: [{ file: "/low/lawn.webp" }, { file: "/low/lawn.webp", top: GRAIN }] },
    { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 2 },
  );
};
export const mown = `uniform sampler2DArray grain1;
float grained(vec2 at, float px, float clover) {
  if (px > 1.2) return 1.0;
  vec2 dx = dFdx(at), dy = dFdy(at); float fine = 0.502, tuft = textureGrad(grain1, vec3(vec2(at.x * 0.8 - at.y * 0.6, at.x * 0.6 + at.y * 0.8) / 9.0, 0.0), dx / 9.0, dy / 9.0).r;
  if (px < 0.25) fine = textureGrad(grain1, vec3(at / 1.6, clover > hash2(floor(at * 40.0)) ? 1.0 : 0.0), dx / 1.6, dy / 1.6).r;
  return 1.0 + (fine - 0.502) * 1.9 + (tuft - 0.502) * 1.1;
}
vec3 mown(vec2 at, vec3 c, float inside, vec2 way, vec3 eye) {
  float px = fwidth(at.x) + fwidth(at.y), wide = smoothstep(0.4, 1.6, px), broad = noise2(at * 0.055 + 3.0), mid = mix(noise2(at * 0.21 + 11.0), 0.5, wide), small = mix(noise2(at * 0.62 + 5.0), 0.5, wide);
  float clover = smoothstep(0.50, 0.62, mid * 0.6 + small * 0.4), dry = smoothstep(0.50, 0.74, broad * 0.6 + (1.0 - mid) * 0.4);
  float blades = grained(at, px, clover); c *= blades;
  c *= mix(vec3(1.0), vec3(0.62, 0.86, 0.72), clover * 0.7); c = mix(c, dot(c, vec3(0.3, 0.6, 0.1)) * vec3(1.22, 1.17, 0.44), dry * (0.24 + 0.2 * uSeason.y));
  float run = dot(at, vec2(-way.y, way.x)) + (broad - 0.5) * 3.0, band = smoothstep(-0.3, 0.3, sin(run * 1.848)) - 0.5;
  c *= 1.0 + 0.15 * band * smoothstep(1.3, 2.0, inside) * (1.0 - wide) - 0.07 * smoothstep(0.2, 0.4, inside) * (1.0 - smoothstep(1.3, 1.7, inside));
  c *= 0.90 + 0.22 * small;
  float worn = (1.0 - smoothstep(0.05, 0.25 + 1.1 * small, inside)) * smoothstep(0.40, 0.65, mid); c = mix(c, vec3(0.17, 0.140, 0.080) * blades, worn * 0.6);
  float may = smoothstep(0.6, 0.95, uSeason.z) * (1.0 - smoothstep(0.05, 0.35, px));
  if (may > 0.0) {
    float low1 = clamp(eye.y / length(eye), 0.16, 1.0); vec2 to = normalize(eye.xz * vec2(1.0, -1.0) + 1e-5), cell = floor(at / 0.34), off = (fract(at / 0.34) - 0.3 - 0.4 * vec2(hash2(cell + 3.1), hash2(cell + 7.7))) * 0.34; off = vec2(dot(off, to) * low1, dot(off, vec2(-to.y, to.x)));
    float many = smoothstep(0.38, 0.72, small * 0.6 + broad * 0.4) * 0.6 + 0.02, size = 0.016 + 0.009 * hash2(cell + 1.3), edge = max(px * 0.5, 0.002), seen = min(1.0, 1.6 * size / edge), pick = may * step(hash2(cell), many), far1 = length(off);
    c *= 1.0 - 0.3 * pick * (1.0 - smoothstep(size, size * 2.4, length(off + vec2(size * 1.1, 0.0)))) * seen;
    c = mix(c, mix(vec3(0.86, 0.50, 0.012), vec3(0.88, 0.66, 0.03), smoothstep(0.0, size, far1)), pick * (1.0 - smoothstep(size - edge * 0.5, size + edge * 0.5, far1)) * seen);
  }
  return c;
}
`;
export const fallen = `vec4 fallen(vec2 at, float bare) {
  vec2 cell = floor(at * 5.3); float some = noise2(at * 0.11);
  if (some < 0.42 || hash2(cell) < mix(0.80 - 0.16 * noise2(at * 0.16), 0.96, bare)) return vec4(0.0);
  vec2 p = fract(at * 5.3) - 0.35 - 0.3 * vec2(hash2(cell + 3.0), hash2(cell + 7.0)); float turn = 6.283 * hash2(cell + 11.0), one = hash2(cell + 1.7), px = fwidth(at.x) + fwidth(at.y);
  p = vec2(p.x * cos(turn) - p.y * sin(turn), p.x * sin(turn) + p.y * cos(turn)); float a = atan(p.y, p.x), lobe = 0.62 + 0.38 * abs(cos(a * 2.5)), far1 = length(p * vec2(1.0, 1.0 + 0.5 * one)) / (0.33 * lobe * (0.75 + 0.35 * one)), soft = clamp(px * 14.0, 0.06, 0.7);
  float vein = 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.10, abs(sin(a * 2.5)) * length(p) * 5.0));
  return vec4(mix(vec3(0.40, 0.11, 0.025), vec3(0.50, 0.30, 0.045), one) * (0.7 + 0.5 * hash2(cell + 5.0)) * vein, (1.0 - smoothstep(1.0 - soft, 1.0 + soft, far1)) * smoothstep(0.42, 0.50, some));
}
`;
