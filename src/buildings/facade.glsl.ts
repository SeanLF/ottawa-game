import { waveField } from "../draw/wave.glsl.ts";
import wave from "../draw/wave.json";
import { garden } from "../green/garden.glsl.ts";
export const shared = `
${waveField}
uniform float uT; uniform vec4 uWave; uniform vec3 uMe; uniform float uStyles; uniform float uTimber[32]; uniform vec4 uDoors[8];
float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise2(p) * 0.5 + noise2(p * 2.1 + 7.3) * 0.3 + noise2(p * 4.3 + 1.7) * 0.2; }
float dreamAt(vec2 p) { float w = clamp((uWave.z - distance(p, uWave.xy)) / ${wave.blend.toFixed(1)}, 0.0, 1.0); w = w * w * (3.0 - 2.0 * w); return uWave.w > 0.5 ? w : 1.0 - w; }
vec3 frontLight(vec2 p) {
  if (uFront.w < 0.5) return vec3(0.0);
  float width = min(${wave.glow.most.toFixed(1)}, ${wave.glow.width.toFixed(1)} + uFront.z * ${wave.glow.spread});
  float gap = abs(distance(p, uFront.xy) - uFront.z) / width;
  float light1 = (1.0 - smoothstep(0.0, 1.0, gap)) * (1.0 - smoothstep(0.0, ${wave.glow.core}, gap) * 0.64);
  return vec3(${wave.glow.light.join(", ")}) * light1 * smoothstep(0.0, width, uFront.z);
}
float low(float h) { return h < 13.2 ? h : 13.2 + (h - 13.2) * 0.2; }
float box1(float a, float b, float x, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }
bool doorway(vec3 p, float more) { for (int k = 0; k < 8; k++) if (distance(p.xy, uDoors[k].xy) < uDoors[k].w + more && p.z < uDoors[k].z + 2.4) return true; return false; }${garden}`;

export const era = `float oldAt(vec2 p) { return cityMix(p, uOld.xyz); }
vec3 flameLit(vec3 c, float old) { return mix(c, c * vec3(0.66, 0.44, 0.24), old * uNight); }`;
