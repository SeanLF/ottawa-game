/** The scenes of the light show. Each is a program of its own, `vec3 scene(vec2 p, float t)`: p in metres on the front, 0 under the tower and at the ground, t in seconds since it began. The block is about 22 m high, the tower 5.5 m to each side and 92 m high. */
const NOISE = `
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return n2(p) * 0.5 + n2(p * 2.03 + 7.1) * 0.25 + n2(p * 4.1 + 3.7) * 0.125; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float tower(vec2 p) { return smoothstep(6.4, 5.8, abs(p.x)) * step(20.0, p.y); }
vec3 stars(vec2 p, float t) { vec2 c = floor(p / 1.6), q = fract(p / 1.6) - 0.5 - (vec2(h2(c), h2(c + 9.0)) - 0.5) * 0.7; float on = step(0.72, h2(c + 3.0)), blink = 0.55 + 0.45 * sin(t * (1.0 + 3.0 * h2(c + 5.0)) + 40.0 * h2(c)); return vec3(0.8, 0.9, 1.0) * on * blink * smoothstep(0.16, 0.02, length(q)); }`;
const LEAF = `
const vec2 L[13] = vec2[13](vec2(0.0, -0.5), vec2(0.015, -0.21), vec2(0.29, -0.25), vec2(0.25, -0.14), vec2(0.46, 0.04), vec2(0.4, 0.07), vec2(0.45, 0.24), vec2(0.29, 0.2), vec2(0.26, 0.27), vec2(0.13, 0.12), vec2(0.19, 0.4), vec2(0.1, 0.35), vec2(0.0, 0.5));
/** Metres to the edge of a maple leaf one metre high, below 0 inside. */
float leaf(vec2 p) { p.x = abs(p.x); if (max(p.x, abs(p.y)) > 0.7) return 0.3; float d = 9.0; bool in1 = false; for (int k = 0; k < 13; k++) { vec2 a = L[k], b = L[k == 12 ? 0 : k + 1], e = b - a, w = p - a; if (k < 12) { vec2 g = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(g, g)); } if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) in1 = !in1; } return in1 ? -sqrt(d) : sqrt(d); }`;
export const scenes: Record<string, string> = {
  // the building wakes: light runs along storeys and pointed arches, from the door outwards and up the tower
  arches: `${NOISE}
float gothic(vec2 q, float w, float h) { q.x = abs(q.x); return q.y < h ? length(vec2(q.x - w, min(q.y, 0.0))) : abs(length(q - vec2(-w, h)) - 2.0 * w); }
float row(vec2 p, float foot, float every, float w, float h, float t, float late) { float k = floor(p.x / every + 0.5); vec2 q = vec2(p.x - k * every, p.y - foot); if (q.y < -0.6 || q.y > h + 2.2 * w) return 0.0; float at = abs(k * every) * 0.05 + late, up = smoothstep(at, at + 2.5, t) * (h + 2.0 * w); float d = gothic(q, w, h); return step(q.y, up) * (exp(-d * 6.5) + 0.05 * exp(-d * 1.2)) + exp(-abs(q.y - up) * 3.0) * exp(-d * 2.0) * step(at, t) * step(t, at + 2.6) * 2.5; }
vec3 scene(vec2 p, float t) {
  float wave = 0.5 + 0.5 * sin(p.x * 0.05 - t * 0.7 + p.y * 0.06), g = 0.0; vec3 warm = mix(vec3(1.0, 0.52, 0.14), vec3(0.16, 0.75, 1.0), smoothstep(0.35, 0.75, wave) * smoothstep(9.0, 16.0, t)), c = mix(vec3(0.02, 0.012, 0.075), vec3(0.055, 0.012, 0.10), wave) * smoothstep(0.0, 3.0, t);
  if (tower(p) < 0.5) { g += row(p, 1.0, 6.4, 2.3, 2.6, t, 0.6) + row(p, 8.6, 3.2, 1.1, 2.2, t, 3.0) + row(p, 14.6, 3.2, 1.1, 2.0, t, 5.0) + row(p, 20.6, 6.4, 1.5, 1.2, t, 7.0); }
  else { float k = floor((p.y - 20.0) / 11.0); g += row(vec2(p.x, p.y - 20.0 - k * 11.0), 0.6, 3.6, 1.3, 5.4, t, 5.0 + k * 0.9) * 1.2; }
  for (int k = 0; k < 4; k++) { float y = k == 0 ? 0.6 : k == 1 ? 8.0 : k == 2 ? 14.0 : 20.0, d = abs(p.y - y); g += exp(-d * 6.0) * smoothstep(0.0, 1.0, t * 26.0 - abs(p.x) - float(k) * 20.0) * 0.7; }
  float lit = step(0.55, h2(vec2(floor(p.x / 3.2 + 0.5), floor(p.y / 6.2) + floor(t * 0.5)))) * smoothstep(18.0, 22.0, t); vec2 q = vec2(p.x - floor(p.x / 3.2 + 0.5) * 3.2, mod(p.y, 6.2) - 3.1);
  g = min(g, 1.5); return c + warm * warm * g * 1.15 + warm.brg * lit * smoothstep(1.0, 0.4, abs(q.x)) * smoothstep(2.0, 1.2, abs(q.y)) * 0.75;
}`,
  aurora: `${NOISE}
vec3 scene(vec2 p, float t) {
  vec3 c = mix(vec3(0.004, 0.02, 0.05), vec3(0.01, 0.008, 0.045), clamp(p.y / 60.0, 0.0, 1.0)) + stars(p, t) * 0.9;
  for (int k = 0; k < 3; k++) { float q = float(k), x = p.x * 0.028 + q * 3.7, sway = fbm(vec2(x * 1.3 + t * 0.045 * (1.0 + q), q * 11.0 + t * 0.05)) * 2.6, low = 3.0 + 8.0 * n2(vec2(x * 1.6 - t * 0.07, q * 5.0)) + q * 3.0, up = p.y - low, rays = 0.35 + 0.65 * n2(vec2((p.x + sway * 16.0) * 0.55 + t * 0.6, q * 3.0 + t * 0.15)), veil = smoothstep(0.0, 1.6, up) * exp(-max(0.0, up) / (13.0 + 26.0 * rays)), much = smoothstep(0.35, 0.7, n2(vec2(x * 0.9 + sway * 0.4, t * 0.06 + q * 9.0)));
    c += mix(vec3(0.05, 1.0, 0.42), mix(vec3(0.05, 0.55, 0.95), vec3(0.75, 0.12, 0.85), q * 0.5), clamp(up / 24.0 + q * 0.16, 0.0, 1.0)) * veil * rays * much * 1.25; }
  return c * smoothstep(0.0, 2.5, t);
}`,
  // the river climbs the walls; a canoe crosses on it, and fish pass below
  river: `${NOISE}
float level(float x, float t) { return -2.0 + 21.0 * smoothstep(0.0, 12.0, t) + 0.55 * sin(x * 0.17 + t * 1.3) + 0.3 * sin(x * 0.41 - t * 1.9); }
float fish(vec2 q, float t) { q.y += 0.13 * sin(q.x * 2.2 + t * 7.0) * smoothstep(0.4, -1.2, q.x); float body = length(q * vec2(0.72, 2.1)) - 0.8; vec2 f = q - vec2(-1.35, 0.0); float fin = max(abs(f.y) - 0.10 - (-f.x) * 0.75, max(f.x - 0.35, -f.x - 0.62)); return min(body, fin); }
vec3 scene(vec2 p, float t) {
  float top = level(p.x, t), under = top - p.y; vec3 sky = mix(vec3(0.30, 0.10, 0.16), vec3(0.03, 0.03, 0.14), clamp((p.y - 12.0) / 50.0, 0.0, 1.0)) * 0.8 + stars(p, t) * 0.4 * smoothstep(30.0, 60.0, p.y);
  if (tower(p) > 0.5) { float fall = n2(vec2(p.x * 2.4, p.y * 0.22 + t * 2.6)) * 0.7 + n2(vec2(p.x * 5.0, p.y * 0.5 + t * 4.0)) * 0.5, on = smoothstep(9.0, 13.0, t - (92.0 - p.y) * 0.03); sky = mix(sky, mix(vec3(0.02, 0.18, 0.34), vec3(0.75, 0.95, 1.0), smoothstep(0.45, 0.95, fall)), on); }
  if (under < 0.0) {
    float x = -92.0 + t * 5.4, y = level(x, t); vec2 q = (p - vec2(x, y + 0.3)) / 2.1; float hull = max(abs(q.x) - 4.3, max(q.y - 0.55 - 0.045 * q.x * q.x * 0.55, -0.4 - q.y));
    vec2 a = q - vec2(1.3, 1.0), b = q - vec2(-1.7, 1.0); float men = min(length(a - vec2(0.0, 1.25)) - 0.36, length(b - vec2(0.0, 1.25)) - 0.36); men = min(men, min(length(a * vec2(1.4, 0.75)) - 0.6, length(b * vec2(1.4, 0.75)) - 0.6)); float r = sin(t * 2.6) * 0.5; vec2 s = turn(r) * (a - vec2(0.8, 0.5)), s2 = turn(r) * (b - vec2(0.8, 0.5)); men = min(men, min(max(abs(s.x) - 0.07, abs(s.y) - 1.5), max(abs(s2.x) - 0.07, abs(s2.y) - 1.5)));
    vec3 c = mix(sky, vec3(1.0, 0.36, 0.06), smoothstep(0.12, -0.06, hull)); return mix(c, vec3(1.0, 0.86, 0.6), smoothstep(0.1, -0.06, men) * step(0.12, hull));
  }
  vec2 w = p * 0.28 + vec2(t * 0.16, 0.0); float a = n2(w + n2(w * 1.7 + t * 0.3) * 1.4), net = pow(1.0 - abs(2.0 * a - 1.0), 7.0); vec3 c = mix(vec3(0.02, 0.42, 0.62), vec3(0.004, 0.05, 0.19), clamp(under / 20.0, 0.0, 1.0)) + vec3(0.35, 0.9, 1.0) * net * 0.55 * exp(-under * 0.06) + vec3(0.8, 1.0, 1.0) * smoothstep(0.35, 0.0, under);
  for (int k = 0; k < 9; k++) { float q = float(k), way = k % 3 == 0 ? -1.0 : 1.0, size = 2.2 + 2.2 * h1(q + 2.0); vec2 at = vec2(way * (mod(t * (3.0 + 2.5 * h1(q)) + h1(q + 5.0) * 200.0, 200.0) - 100.0), 2.5 + 12.0 * h1(q + 8.0) + sin(t * 0.7 + q) * 0.8), f = (p - at) / size; f.x *= way; if (abs(f.x) < 2.2 && abs(f.y) < 1.0) c = mix(c, mix(vec3(1.0, 0.42, 0.10), vec3(0.75, 0.95, 1.0), step(0.5, h1(q + 11.0))), smoothstep(0.08, -0.05, fish(f, t + q * 2.0)) * 0.92 * step(at.y + 1.0, level(at.x, t))); }
  return c;
}`,
  // a summer's green turns to gold and red, and the leaves come down
  leaves: `${NOISE}${LEAF}
vec3 scene(vec2 p, float t) {
  float turns = smoothstep(4.0, 24.0, t + 6.0 * (n2(p * 0.07) - 0.5) - p.y * 0.08), light = fbm(p * 0.5 + vec2(t * 0.12, 0.0)), dabs = n2(p * 1.5); vec3 c = mix(mix(vec3(0.015, 0.16, 0.03), vec3(0.75, 0.36, 0.02), smoothstep(0.0, 0.5, turns)), vec3(0.62, 0.035, 0.015), smoothstep(0.45, 1.0, turns)) * (0.25 + 1.1 * light) * (0.7 + 0.5 * dabs);
  for (int k = 0; k < 3; k++) { float q = float(k), size = 13.5 - q * 3.6, falls = t * (2.6 + q * 0.8); vec2 g = vec2(p.x + 1.6 * sin(p.y * 0.12 + t * 0.6 + q), p.y + falls) / size, cell = floor(g); float own = h2(cell + q * 17.0); if (own < 0.36) continue; vec2 f = fract(g) - 0.5 - (vec2(h2(cell + 3.0), h2(cell + 6.0)) - 0.5) * 0.34; f = turn(sin(t * (0.7 + own) + own * 30.0) * 1.3 + own * 6.28) * f; float flip = 0.55 + 0.45 * abs(cos(t * (0.8 + own) + own * 12.0)); f.x /= flip; float d = leaf(f * 1.5); vec3 dye = mix(vec3(1.0, 0.62, 0.05), vec3(1.0, 0.07, 0.03), clamp(turns * 1.2 - 0.2 + (own - 0.7) * 1.2, 0.0, 1.0)); dye = mix(vec3(0.25, 0.85, 0.12), dye, smoothstep(0.1, 0.45, turns)); c = mix(c, dye * (0.75 + 0.5 * flip), smoothstep(0.02, -0.02, d)); }
  return c * smoothstep(0.0, 2.0, t);
}`,
  // an evening on the prairie: the sun goes down behind the tower and geese cross in a wedge
  wheat: `${NOISE}
float goose(vec2 q, float beat) { float wing = abs(q.y - 0.55 * abs(q.x) * beat + 0.16 * q.x * q.x * beat) - 0.13 * (1.35 - abs(q.x)); wing = max(wing, abs(q.x) - 1.3); return min(wing, length(q * vec2(1.0, 1.6) - vec2(0.0, 0.0)) - 0.24); }
vec3 scene(vec2 p, float t) {
  float down = clamp(t / 36.0, 0.0, 1.0); vec2 sun = vec2(0.0, 62.0 - 44.0 * down); vec3 c = mix(vec3(1.0, 0.36, 0.05), vec3(0.24, 0.05, 0.26), clamp(p.y / 55.0 + 0.35 * down, 0.0, 1.0)); float s = length(p - sun); c += vec3(1.0, 0.62, 0.18) * (smoothstep(9.0, 8.4, s) * 1.1 + 0.6 * exp(-max(0.0, s - 8.0) * 0.06)); c *= 0.8 + 0.3 * fbm(vec2(p.x * 0.03 + t * 0.02, p.y * 0.35));
  for (int k = 0; k < 9; k++) { float q = float(k) - 4.0; vec2 at = vec2(-105.0 + t * 7.4 - abs(q) * 5.4, 16.4 + q * 1.7 + 0.8 * sin(t * 0.5) + (q > 0.0 ? -0.2 : 0.0)); vec2 f = (p - at) / 1.9; if (abs(f.x) < 2.0 && abs(f.y) < 2.0) c = mix(c, vec3(0.012, 0.008, 0.02), smoothstep(0.07, -0.05, goose(f.yx * vec2(1.0, 1.0) * mat2(0.0, 1.0, 1.0, 0.0), sin(t * 6.0 + q * 0.9)))); }
  for (int k = 0; k < 3; k++) { float q = float(k), wind = sin(p.x * 0.06 - t * 1.1 + q) * 0.9 + 0.4 * sin(p.x * 0.23 - t * 2.0), high = 8.6 - q * 2.2, x = (p.x - wind * p.y * 0.13) / (0.62 + q * 0.2), cell = floor(x), own = h2(vec2(cell, q)), f = abs(fract(x) - 0.5), tall = high * (0.78 + 0.3 * own), ear = tall - 2.0; if (p.y > tall) continue; float w = p.y > ear ? 0.36 * sin(3.14 * clamp((p.y - ear) / 2.0, 0.0, 1.0)) * (0.75 + 0.25 * sin(p.y * 13.0)) : 0.09; c = mix(c, mix(vec3(0.35, 0.13, 0.015), vec3(1.0, 0.66, 0.16), (0.35 + 0.65 * own) * (0.4 + 0.6 * p.y / tall)) * (1.0 - 0.18 * q), smoothstep(w + 0.05, w - 0.02, f)); }
  return c * 0.95;
}`,
  // the flag in the wind across the whole front, and at the end sparks
  flag: `${NOISE}${LEAF}
vec3 scene(vec2 p, float t) {
  float swell = sin(p.x * 0.07 - t * 1.7 + p.y * 0.05) + 0.5 * sin(p.x * 0.16 - t * 2.6 - p.y * 0.09), open = smoothstep(0.0, 4.0, t) * 90.0; if (abs(p.x) > open) return vec3(0.0); vec2 q = p + vec2(0.0, swell * 0.45); const vec3 RED = vec3(0.86, 0.015, 0.02), WHITE = vec3(0.92, 0.90, 0.86); vec3 c = abs(q.x + swell * 0.4) > 34.0 ? RED : WHITE;
  if (tower(p) > 0.5) { float k = floor((p.y - 26.0 - t * 1.4) / 9.5), y = p.y - 26.0 - t * 1.4 - (k + 0.5) * 9.5; c = mix(WHITE, RED, smoothstep(0.02, -0.02, leaf(vec2(p.x, y) / 8.4))); }
  else c = mix(c, RED, smoothstep(0.015, -0.015, leaf(vec2(q.x, q.y - 10.6) / 19.0)));
  c *= 0.62 + 0.24 * swell; float end = smoothstep(22.0, 25.0, t); if (end > 0.0) { for (int k = 0; k < 7; k++) { float n = float(k), beat = t * 0.55 + h1(n) , w = floor(beat), age = fract(beat); vec2 at = vec2((h1(n * 3.1 + w) - 0.5) * 140.0, 7.0 + 11.0 * h1(n * 5.7 + w)); if (k == 0) at = vec2(0.0, 62.0); vec2 d = p - at; float r = length(d), a = atan(d.y, d.x), ray = pow(0.5 + 0.5 * cos(a * 18.0), 12.0); c += mix(vec3(1.0, 0.75, 0.3), vec3(1.0, 0.2, 0.15), h1(n + w)) * end * ray * exp(-abs(r - 15.0 * sqrt(age)) * 0.7) * (1.0 - age) * 1.6; } }
  return c;
}`,
  snow: `${NOISE}
float crystal(vec2 q, float own) { float a = atan(q.y, q.x), r = length(q); a = abs(mod(a, 1.0472) - 0.5236); vec2 f = r * vec2(cos(a), sin(a)); float d = max(f.y - 0.035, f.x - 1.0); for (int k = 1; k < 4; k++) { float at = 0.22 + 0.21 * float(k) + 0.05 * own, far = (0.40 - 0.09 * float(k)) * (0.7 + 0.6 * fract(own * 7.0 * float(k))); vec2 g = f - vec2(at, 0.0); g = vec2(dot(g, vec2(0.5, 0.866)), dot(g, vec2(-0.866, 0.5))); d = min(d, max(abs(g.y) - 0.03, max(-g.x, g.x - far))); } return min(d, abs(r - 0.16) - 0.025); }
vec3 scene(vec2 p, float t) {
  vec3 c = mix(vec3(0.03, 0.16, 0.42), vec3(0.008, 0.02, 0.13), clamp(p.y / 45.0, 0.0, 1.0)) * (0.7 + 0.6 * fbm(p * 0.09 + t * 0.03));
  float frost = smoothstep(0.0, 26.0, t) * 15.0, edge = min(min(p.y, abs(p.y - 21.0) + 2.0), 74.0 - abs(p.x)), web = n2(p * 1.2) * 4.0 + n2(p * 3.6) * 2.4; c += vec3(0.55, 0.85, 1.0) * smoothstep(1.5, -1.5, edge + web - frost * 0.55) * (0.22 + 0.5 * pow(n2(p * 5.0 + 3.0), 3.0));
  for (int k = 0; k < 3; k++) { float q = float(k), size = 11.0 - 3.2 * q; vec2 g = (p + vec2(1.4 * sin(t * 0.35 + q * 2.0 + p.y * 0.05), t * (1.1 + 0.5 * q))) / size, cell = floor(g); float own = h2(cell + q * 31.0); if (own < 0.4) continue; vec2 f = fract(g) - 0.5 - (vec2(h2(cell + 1.0), h2(cell + 2.0)) - 0.5) * 0.25; f = turn(t * (own - 0.7) * 0.9 + own * 9.0) * f * 2.9; float d = crystal(f, own); c += vec3(0.75, 0.93, 1.0) * (smoothstep(0.03, -0.02, d) * 0.95 + 0.14 * exp(-max(d, 0.0) * 8.0)); }
  vec2 g = vec2(p.x + sin(p.y * 0.3 + t) * 0.5, p.y + t * 4.0) / 1.5, cell = floor(g); c += vec3(0.9, 0.97, 1.0) * step(0.6, h2(cell)) * smoothstep(0.16, 0.05, length(fract(g) - 0.5 - (vec2(h2(cell + 4.0), h2(cell + 8.0)) - 0.5) * 0.6)) * 0.8;
  return c * smoothstep(0.0, 2.0, t);
}`,
  // strings of coloured bulbs along every storey, and the tower as the tree
  bulbs: `${NOISE}
vec3 dye(float n) { float k = floor(h1(n) * 5.0); return k < 1.0 ? vec3(1.0, 0.06, 0.03) : k < 2.0 ? vec3(0.05, 0.85, 0.12) : k < 3.0 ? vec3(0.08, 0.28, 1.0) : k < 4.0 ? vec3(1.0, 0.55, 0.05) : vec3(0.95, 0.12, 0.75); }
vec3 line(vec2 p, float foot, float t, float n, float wide) { float k = floor(p.x / wide), u = fract(p.x / wide), y = foot - 7.0 * u * (1.0 - u); if (abs(p.y - y) > 2.2) return vec3(0.0); vec3 c = vec3(0.0); for (int s = -1; s < 2; s++) { float b = floor(p.x / 1.25) + float(s), x = (b + 0.5) * 1.25, v = fract(x / wide), own = b + n * 57.0; vec2 q = p - vec2(x, foot - 7.0 * v * (1.0 - v) - 0.45); float on = 0.25 + 0.75 * smoothstep(-0.2, 0.3, sin(t * 2.4 + h1(own + 2.0) * 6.28 + step(16.0, t) * (x * 0.4 - t * 5.0))), r = length(q * vec2(1.35, 1.0)); c += dye(own) * on * (smoothstep(0.42, 0.30, r) * 1.5 + 0.30 * exp(-r * 1.7)); } return c + vec3(0.02, 0.05, 0.02) * smoothstep(0.12, 0.04, abs(p.y - y)); }
vec3 scene(vec2 p, float t) {
  float on = smoothstep(0.0, 10.0, t) * 84.0; vec3 c = mix(vec3(0.11, 0.012, 0.014), vec3(0.012, 0.065, 0.02), smoothstep(-0.2, 0.2, sin(p.x * 0.147))) * (0.7 + 0.3 * sin(t * 0.8)) ;
  if (tower(p) > 0.5) { float up = (p.y - 20.0) / 72.0, wide = 5.9 * (1.0 - 0.62 * fract(up * 6.0)), tree = smoothstep(wide + 0.3, wide - 0.3, abs(p.x)); c = mix(vec3(0.008, 0.02, 0.06), vec3(0.015, 0.20, 0.045) * (0.6 + 0.7 * n2(p * vec2(3.0, 1.2))), tree); vec2 g = vec2(p.x, p.y + p.x * 0.35) / 1.9, cell = floor(g); float r = length(fract(g) - 0.5), blink = 0.3 + 0.7 * smoothstep(0.0, 0.5, sin(t * 2.2 + h2(cell) * 6.28)); c += tree * step(0.35, h2(cell + 5.0)) * dye(h2(cell) * 90.0) * blink * (smoothstep(0.24, 0.14, r) * 1.6 + 0.3 * exp(-r * 5.0)); vec2 s = p - vec2(0.0, 84.0); float a = atan(s.x, s.y), star = length(s) - 1.9 - 1.6 * pow(abs(cos(a * 2.5)), 3.0); c += vec3(1.0, 0.8, 0.35) * (smoothstep(0.2, -0.2, star) * 1.4 + 0.5 * exp(-max(star, 0.0) * 0.45)); return c * smoothstep(0.0, 3.0, t); }
  if (abs(p.x) < on) c += line(p, 8.6, t, 1.0, 10.7) + line(p + vec2(5.0, 0.0), 14.6, t, 2.0, 10.7) + line(p, 21.0, t, 3.0, 10.7) + line(p + vec2(3.0, 0.0), 26.5, t, 4.0, 10.7);
  return c;
}`,
  // a sweater for the building, knitted row by row
  knit: `${NOISE}
float art(vec2 c) { float y = mod(c.y, 48.0), x; if (y < 2.0 || (y > 16.0 && y < 18.0) || (y > 30.0 && y < 32.0)) return mod(c.x + floor(y), 4.0) < 2.0 ? 1.0 : 0.0; if (y > 3.0 && y < 16.0) { x = abs(mod(c.x, 18.0) - 9.0); float k = y - 4.0; return k < 2.0 ? step(x, 0.9) : step(x, 7.0 - mod(k - 2.0, 4.0) * 1.6 - floor((k - 2.0) / 4.0) * 1.5); } if (y > 18.0 && y < 30.0) { vec2 q = vec2(mod(c.x, 22.0) - 11.0, y - 18.5); float body = step(abs(q.x), 4.5) * step(4.0, q.y) * step(q.y, 7.0), legs = step(q.y, 4.0) * (step(abs(abs(q.x) - 4.0), 0.6) + step(abs(abs(q.x) - 2.5), 0.6)), neck = step(abs(q.x - 5.5), 1.1) * step(5.0, q.y) * step(q.y, 9.0), head = step(abs(q.x - 7.0), 1.6) * step(7.6, q.y) * step(q.y, 9.4), horn = step(9.4, q.y) * step(q.y, 11.6) * step(abs(abs(q.x - 5.6) - 1.4 - (q.y - 9.4) * 0.5), 0.65); return clamp(body + legs + neck + head + horn, 0.0, 1.0); } if (y > 33.0) { vec2 q = vec2(mod(c.x + 8.0, 16.0) - 8.0, y - 40.0); q = abs(q); return (min(q.x, q.y) < 0.8 && max(q.x, q.y) < 6.5) || (abs(q.x - q.y) < 0.9 && max(q.x, q.y) < 4.6) ? 1.0 : 0.0; } return 0.0; }
vec3 scene(vec2 p, float t) {
  float size = 0.46, on = t * 5.2; bool cap = tower(p) > 0.5; vec2 g = p / vec2(size * 1.15, size), k = floor(g), f = fract(g) - vec2(0.5, 0.5); float made = p.y < 24.0 ? step(p.y * 1.6 + 1.6 * sin(p.x * 0.2 + t), on) : step(p.y * 0.9, on); float slant = abs(f.x) * 1.2, v = fract(f.y + 0.5 - slant + 1.0), yarn = 0.45 + 0.75 * sin(3.14159 * v) * smoothstep(0.52, 0.40, abs(f.x)) * smoothstep(0.0, 0.10, abs(f.x)), fuzz = 0.85 + 0.3 * n2(p * 9.0);
  const vec3 RED = vec3(0.70, 0.02, 0.025), CREAM = vec3(0.95, 0.88, 0.72), GREEN = vec3(0.02, 0.22, 0.10); vec3 ground = cap ? (mod(floor(p.y / 6.0), 2.0) < 1.0 ? RED : CREAM) : (mod(k.y + 0.5, 96.0) < 48.0 ? RED : GREEN); vec3 c = mix(ground, cap ? ground : CREAM, cap ? 0.0 : art(k)); if (cap && p.y > 80.0) c = CREAM * (0.7 + 0.5 * n2(p * 2.5));
  float row = p.y < 24.0 ? on - p.y * 1.6 - 1.6 * sin(p.x * 0.2 + t) : on - p.y * 0.9; return c * yarn * fuzz * made + vec3(1.0, 0.8, 0.4) * exp(-abs(row) * 1.1) * 0.9 * step(row, 1.0) * step(0.2, p.y);
}`,
};
