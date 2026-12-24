export const garden = `
uniform vec4 uGarden;
float wintered(float share, float seed) { return step(hash1(seed + 23.0) * 0.98 + 0.01, share); }
vec3 straw(vec3 c, vec2 at) { float l = dot(c, vec3(0.3, 0.6, 0.1)), dull = smoothstep(0.52, 0.80, noise2(at * 0.31) * 0.6 + noise2(at * 2.3) * 0.4); return l * mix(vec3(1.95, 1.52, 0.80), vec3(1.12, 1.18, 0.55), dull); }
vec3 boxed(vec3 leaf, vec3 petal, float bloom, vec2 at, float seed) {
  float l = dot(leaf, vec3(0.3, 0.6, 0.1)), n = noise2(at * 13.0 + seed * 3.1); vec3 cold = vec3(0.17, 0.36, 0.20) * l;
  cold = mix(cold, vec3(0.30, 0.035, 0.028) * (0.5 + 3.0 * l), step(0.70, n)); cold = mix(cold, vec3(0.36, 0.25, 0.12) * (0.4 + 3.0 * l), step(0.82, n)); cold = mix(cold, vec3(0.40, 0.03, 0.02), 0.9 * step(0.86, noise2(at * 24.0 - seed)));
  return mix(mix(leaf, petal, bloom), cold, wintered(uGarden.z, seed));
}
vec3 vined(vec3 leaf, vec3 petal, float bloom, vec2 at, float seed) { float l = dot(leaf, vec3(0.3, 0.6, 0.1)); return mix(mix(leaf, petal, bloom), vec3(0.105, 0.068, 0.042) * (0.7 + 2.0 * l), wintered(uGarden.w, seed)); }
float stems(vec2 at, float seed, float px) {
  if (wintered(uGarden.w, seed) < 0.5) return 1.0;
  float a = abs(fract(at.x * 4.0 + 1.1 * noise2(at * vec2(1.3, 1.9) + seed)) - 0.5) / 4.0, b = abs(fract(at.x * 7.0 - 1.9 * noise2(at * vec2(2.1, 3.1) - seed)) - 0.5) / 7.0 + 0.02 * step(0.55, noise2(at * 2.3 + seed));
  return mix(1.0 - smoothstep(0.006, 0.007 + px, min(a, b + 0.002)), 0.12, smoothstep(0.02, 0.07, px));
}`;
