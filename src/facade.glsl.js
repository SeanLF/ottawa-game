export const shared = `
uniform float uT; uniform vec4 uWave; uniform vec3 uMe;
float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise2(p) * 0.5 + noise2(p * 2.1 + 7.3) * 0.3 + noise2(p * 4.3 + 1.7) * 0.2; }
float dreamAt(vec2 p) { float w = clamp((uWave.z - distance(p, uWave.xy)) / 45.0, 0.0, 1.0); w = w * w * (3.0 - 2.0 * w); return uWave.w > 0.5 ? w : 1.0 - w; }
float low(float h) { return h < 13.2 ? h : 13.2 + (h - 13.2) * 0.2; }
float box1(float a, float b, float x, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }`;

export const facade = `
struct Skin { vec3 col; float rough; vec3 glow; };
Skin today(vec2 q, float len, float top, float seed, float far) {
  float n = max(1.0, floor(len / (2.4 + 1.2 * hash1(seed)))), s = q.x / len * n;
  float r = (q.y - 0.3) / 3.5; vec2 f = vec2(fract(s), fract(r)); vec2 id = vec2(floor(s), floor(r));
  vec3 tones = mix(mix(vec3(0.42, 0.24, 0.17), vec3(0.55, 0.50, 0.42), step(0.35, hash1(seed + 3.0))), vec3(0.36, 0.38, 0.39), step(0.72, hash1(seed + 5.0)));
  float sx = fwidth(s) + 0.01, sy = fwidth(r) + 0.01, near = 1.0 - smoothstep(0.35, 0.9, max(sx, sy));
  float pane = box1(0.2, 0.8, f.x, sx) * box1(0.24, 0.82, f.y, sy) * near * step(1.6, len) * step(q.y, top - 0.6);
  vec3 wall = tones * (0.85 + 0.25 * noise2(q * 0.7 + seed));
  wall *= 1.0 - 0.18 * box1(0.0, 0.07, f.y, sy) * near;
  Skin k; k.col = mix(wall, mix(vec3(0.05, 0.07, 0.09), vec3(0.18, 0.22, 0.25), hash2(id + seed)), pane); k.rough = mix(0.9, 0.12, pane); k.glow = vec3(0.0); return k;
}
Skin timber(vec2 q, float len, float top, float seed, float far) {
  float first = 4.1, storey = 3.3, up = q.y < first ? q.y / first : fract((q.y - first) / storey), level = q.y < first ? 0.0 : floor((q.y - first) / storey) + 1.0, tall = q.y < first ? first : storey;
  float n = max(1.0, floor(len / (3.0 + 1.3 * hash1(seed + 1.0)) + 0.5)), wide = len / n, s = q.x / wide, bay = floor(s), a = fract(s) * wide, b = up * tall;
  float px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, fine = 1.0 - smoothstep(0.02, 0.10, max(px, py)), mid1 = 1.0 - smoothstep(0.25, 0.9, max(px, py));
  float w = hash1(seed + 11.0), kind = hash2(vec2(bay, level) + seed);
  vec3 wood = w < 0.3 ? vec3(0.55, 0.33, 0.15) : w < 0.5 ? vec3(0.42, 0.22, 0.11) : w < 0.66 ? vec3(0.44, 0.38, 0.30) : w < 0.78 ? vec3(0.10, 0.08, 0.07) : w < 0.9 ? vec3(0.60, 0.42, 0.22) : vec3(0.34, 0.12, 0.08);
  float grain = noise2(vec2(q.x * 1.3, q.y * 14.0) + seed) * 0.6 + noise2(vec2(q.x * 4.0, q.y * 60.0)) * 0.4 * fine;
  vec3 post = wood * (0.72 + 0.4 * grain), slat = wood * 1.12 * (0.72 + 0.35 * grain);
  slat *= 1.0 - 0.5 * fine * (1.0 - box1(0.012, 0.088, mod(a, 0.1), px));
  bool shop = level < 0.5;
  float pw = 0.13, bh = shop ? 0.42 : 0.30;
  float inside = box1(pw, wide - pw, a, px) * box1(shop ? 0.12 : 0.05, tall - bh, b, py);
  bool open = shop ? kind < 0.86 : kind < 0.66;
  float l0 = shop ? 0.5 : 0.14, sill = shop ? 0.55 : (kind < 0.33 ? 0.12 : 0.85);
  float glass = open ? box1(pw + 0.1, wide - pw - 0.1, a, px) * box1(sill, tall - bh - 0.12, b, py) : 0.0;
  float part = floor(wide / 1.25) + 1.0, mull = abs(fract(a / wide * part) - 0.5) * wide / part;
  glass *= mix(1.0, 1.0 - (1.0 - smoothstep(0.035 - px, 0.035 + px, wide / part * 0.5 - mull)), mid1);
  if (shop) glass *= 1.0 - box1(2.62, 2.70, b, py) * mid1;
  vec3 col = mix(post, slat, inside);
  float lit = hash2(vec2(bay * 3.1, level * 7.7) + seed), depth = b / tall;
  vec3 room = mix(vec3(0.36, 0.21, 0.10), vec3(0.62, 0.42, 0.22), depth) * (0.35 + 0.75 * lit);
  room *= 0.55 + 0.6 * noise2(vec2(q.x * 2.3 + level * 9.0, q.y * 1.7));
  if (!shop) room = mix(room, vec3(0.55, 0.50, 0.42), 0.5 * step(0.62, lit) * box1(0.0, 0.32 + 0.2 * kind, a / wide, 0.02));
  col = mix(col, room * 0.5, glass);
  float shade = 1.0 - 0.45 * smoothstep(0.5, 0.0, tall - bh - b) * inside - 0.25 * smoothstep(0.25, 0.0, a - pw) * inside;
  col *= shade;
  col *= 1.0 - 0.35 * box1(tall - 0.06, tall + 0.02, b, py);
  float bed = hash2(vec2(bay, level + 40.0) + seed), leafy = 0.0;
  float hang = noise2(vec2(q.x * 3.1, level * 13.0) + seed) * 0.9 + noise2(vec2(q.x * 11.0, level * 3.0)) * 0.35;
  if (!shop && bed < 0.62) leafy = max(leafy, 1.0 - smoothstep(-0.04, 0.04, b - 0.30 - 0.55 * hang));
  float bed2 = hash2(vec2(bay, level + 41.0) + seed);
  if (bed2 < 0.62) leafy = max(leafy, smoothstep(-0.04, 0.04, b - (tall - 0.12 - 0.85 * hang * hang)));
  if (hash1(seed + bay * 1.7) < 0.14) leafy = max(leafy, smoothstep(0.42, 0.52, fbm(q * 1.4 + seed)) * smoothstep(top * 0.95, top * 0.4, q.y));
  float tuft = noise2(q * 9.0 + seed) * 0.6 + noise2(q * 23.0) * 0.4 * fine + 0.2 * (1.0 - fine);
  vec3 leaf = mix(vec3(0.05, 0.12, 0.03), vec3(0.24, 0.36, 0.09), tuft); leaf = mix(leaf, vec3(0.62, 0.20, 0.24), step(0.83, noise2(q * 7.0 + 31.0)) * step(0.6, hash1(seed + bay)) * fine);
  col = mix(col, leaf, leafy * mid1 + leafy * 0.7 * (1.0 - mid1));
  if (q.y > top - 0.34) col = post * 0.8;
  if (shop && b > tall - bh && kind < 0.86 && len > 3.0) { vec3 paint = hash2(vec2(bay, seed)) < 0.5 ? vec3(0.08, 0.20, 0.17) : vec3(0.42, 0.13, 0.08); col = mix(post, paint, 0.0); }
  Skin k; k.col = col; k.rough = mix(0.78, 0.08, glass * (1.0 - leafy)); k.glow = room * glass * (1.0 - leafy) * (shop ? 0.55 : 0.30 * step(0.35, lit)); return k;
}`;
