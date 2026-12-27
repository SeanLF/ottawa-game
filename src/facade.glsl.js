import wave from "./wave.json";
import { shatters } from "./crash/panes.glsl.ts";
import { rooms } from "./design/rooms.glsl.js";
import { garden } from "./garden.glsl.js";
export const shared = `
uniform float uT; uniform vec4 uWave; uniform vec4 uFront; uniform vec3 uMe; uniform float uStyles; uniform float uTimber[32]; uniform vec4 uDoors[8];
float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise2(p) * 0.5 + noise2(p * 2.1 + 7.3) * 0.3 + noise2(p * 4.3 + 1.7) * 0.2; }
float dreamAt(vec2 p) { float w = clamp((uWave.z - distance(p, uWave.xy)) / ${wave.blend.toFixed(1)}, 0.0, 1.0); w = w * w * (3.0 - 2.0 * w); return uWave.w > 0.5 ? w : 1.0 - w; }
float cityMix(vec2 p, vec3 strengths) {
  if (uFront.w == 0.0) return strengths.x;
  if (strengths.y == strengths.z) return strengths.y;
  return mix(strengths.y, strengths.z, smoothstep(0.0, ${wave.blend.toFixed(1)}, uFront.z - distance(p, uFront.xy)));
}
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

export const sky = `
vec3 skyIn(vec3 r, float seed) {
  vec3 c = mix(vec3(0.66, 0.73, 0.78), vec3(0.16, 0.36, 0.66), pow(max(r.y, 0.0), 0.55)); float dimS = 1.0 - 0.965 * uNight; vec2 cl = r.xz / (abs(r.y) + 0.18) * 1.4;
  c = mix(c, vec3(0.92, 0.91, 0.88), smoothstep(0.5, 0.85, noise2(cl) * 0.6 + noise2(cl * 2.7) * 0.4) * 0.7);
  float roofs = 0.10 + 0.34 * hash1(floor(r.x / max(r.z, 0.15) * 2.2) + floor(seed)); vec3 wall = mix(vec3(0.20, 0.16, 0.13), vec3(0.27, 0.27, 0.27), hash1(floor(r.x / max(r.z, 0.15) * 2.2) + 4.0));
  return mix(wall, c, smoothstep(roofs - 0.02, roofs + 0.02, r.y)) * dimS;
}
`;
export const facade = `
struct Skin { vec3 col; float rough; vec3 glow; }; bool shut1 = false;
${shatters}
${rooms}
${sky}vec3 based(vec3 col, vec2 q) {
  float down = vFoot.x - q.y, px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, fine = 1.0 - smoothstep(0.03, 0.16, max(px, py));
  vec2 st = q / vec2(0.74, 0.36); st.x += 0.5 * mod(floor(st.y), 2.0) + 0.22 * hash1(floor(st.y)); vec2 sf = fract(st);
  float joint = 1.0 - box1(0.02, 0.98, sf.x, px / 0.74) * box1(0.04, 0.96, sf.y, py / 0.36), one = hash2(floor(st));
  vec3 stone = mix(vec3(0.30, 0.275, 0.24), vec3(0.43, 0.395, 0.335), mix(0.5, one, fine)) * (0.84 + 0.3 * noise2(q * 1.1)); stone = mix(stone, vec3(0.17, 0.155, 0.135), joint * 0.6 * fine);
  return mix(col, stone, smoothstep(0.0, py, down));
}
/* The part of kind behind the point says that nobody sells anything here: 0.15 with a low ground floor, 0.35 with one as high as the shops beside it. */
Skin today(vec2 q, float len, float top, float seed, float kind, vec3 ray, float old) {
  float h1 = hash1(seed + 3.0), h2 = hash1(seed + 5.0), h3 = hash1(seed + 8.0), px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, wide1 = max(px, py), fine = 1.0 - smoothstep(0.012, 0.05, wide1), mid1 = 1.0 - smoothstep(0.35, 1.3, wide1);
  bool home = kind > 0.5 && kind < 1.5, campus = kind > 6.5, glassy = kind > 1.5 && kind < 2.5 || kind > 8.5, slab = kind > 2.5 && kind < 3.5 || campus && kind < 7.5, row = kind > 3.5 && kind < 4.5, civic = kind > 4.5 && !glassy && !slab, lived = fract(kind) > 0.1 && fract(kind) < 0.4;
  float under1 = home ? 3.0 : civic ? 4.6 : lived && fract(kind) < 0.25 ? 3.3 : 4.2;
  float first = min(under1, max(2.5, top - 0.5)), storey = home ? 2.9 : glassy ? 3.8 : slab ? 3.0 + 0.5 * h2 : civic ? 4.2 : 3.5, rest = top - first - 0.7, count = max(1.0, floor(rest / storey + 0.5));
  if (rest > 2.0) storey = rest / count;
  float own1 = min(under1, max(2.5, top - vFoot.x - 0.5)), line = vFoot.x + own1;
  bool low1 = q.y < line, crown = q.y > top - 0.7, shop = low1 && !home && !civic && !campus && !lived && !shut1;
  float aim = shop ? 4.2 + fract(seed) : home ? 2.8 : glassy ? 1.5 : slab ? 3.0 + h1 : civic ? 3.3 : 2.6 + 0.7 * h3, n = max(1.0, floor(len / aim + 0.5)), wide = len / n, bay = floor(q.x / wide), a = q.x - bay * wide, level = low1 ? 0.0 : floor((q.y - first) / storey) + 1.0, b = low1 ? q.y - vFoot.x : q.y - first - (level - 1.0) * storey, tall = low1 ? own1 : storey, each1 = row ? 4.0 : 9.0, last1 = min(n, each1); bool entry = lived && low1 && mod(bay, each1) == floor(last1 * 0.5) && wide > 1.3; bay += partOf(vFoot.y) * 13.0;
  vec4 w = vec4(0.23 * wide, 0.77 * wide, 0.9, tall - 0.55); float deep = 0.16;
  if (home) w = vec4(0.5 * wide - 0.55, 0.5 * wide + 0.55, 0.95, tall - 0.5);
  if (glassy) { w = vec4(0.03, wide - 0.03, 0.0, tall - 0.9); deep = 0.05; }
  if (slab) { w = h1 < 0.5 ? vec4(0.06, wide - 0.06, 1.0, tall - 0.55) : vec4(0.35, wide - 0.35, 0.8, tall - 0.5); deep = h1 < 0.5 ? 0.12 : 0.38; }
  if (civic) { w = vec4(0.5 * wide - 0.65, 0.5 * wide + 0.65, 0.8, tall - 0.7); deep = 0.34; }
  if (lived && low1) { w.w = min(w.w, 2.55); w.z = max(w.z, 0.7); }
  bool door = partOf(vFoot.y) > -0.5 && (entry || (shop || home && low1) && hash2(vec2(bay, 3.0) + seed) < (home ? 0.4 : 0.3)), leafy1 = door && (home || lived && row);
  if (shop) { w = vec4(0.22, wide - 0.22, 0.45, min(tall - 1.05, 3.0)); deep = 0.22; } if (door) w = leafy1 ? vec4(0.5 * wide - 0.48, 0.5 * wide + 0.48, 0.1, 2.25) : lived ? vec4(max(0.12, 0.5 * wide - 1.0), min(wide - 0.12, 0.5 * wide + 1.0), 0.04, 2.45) : vec4(0.22, wide - 0.22, 0.05, min(tall - 1.05, 3.0));
  float use = step(1.7, len) * step(w.x + 0.3, w.y) * (crown || rest < 1.6 && !low1 || !low1 && first + (level - 1.0) * storey < line - 0.8 || vFoot.x < -50.0 && q.y < first ? 0.0 : 1.0) * mid1;
  vec2 slip = ray.xy / max(-ray.z, 0.14), g = vec2(a, b) + slip * deep;
  float hole = box1(w.x, w.y, a, px) * box1(w.z, w.w, b, py) * use, pane = hole * box1(w.x, w.y, g.x, px) * box1(w.z, w.w, g.y, py);
  vec3 wall; float rough = 0.92, spread = noise2(q * 0.45 + seed);
  if (home || row || kind < 0.5 || civic && campus && h2 < 0.6) {
    vec3 clay = h1 < 0.45 ? vec3(0.30, 0.105, 0.065) : h1 < 0.7 ? vec3(0.36, 0.19, 0.11) : h1 < 0.85 ? vec3(0.42, 0.33, 0.23) : vec3(0.17, 0.10, 0.08);
    vec2 br = q / vec2(0.215, 0.075); br.x += 0.5 * mod(floor(br.y), 2.0); vec2 bf = fract(br); float mortar = 1.0 - box1(0.05, 0.95, bf.x, px / 0.215) * box1(0.13, 0.87, bf.y, py / 0.075);
    wall = clay * (0.82 + 0.36 * mix(0.5, hash2(floor(br)), fine)); wall = mix(wall, vec3(0.42, 0.39, 0.35), mortar * 0.6 * fine + 0.10 * (1.0 - fine));
    if ((home && h2 < 0.55) || (row && h2 < 0.3)) { vec3 paint = h3 < 0.25 ? vec3(0.62, 0.60, 0.54) : h3 < 0.45 ? vec3(0.34, 0.40, 0.42) : h3 < 0.65 ? vec3(0.52, 0.47, 0.35) : h3 < 0.8 ? vec3(0.20, 0.27, 0.24) : vec3(0.45, 0.45, 0.44); float lap = fract(q.y / 0.14); wall = paint * (0.95 + 0.1 * spread) * (1.0 - 0.35 * fine * (1.0 - smoothstep(0.0, 0.16, lap))); }
    float lintel = box1(w.x - 0.12, w.y + 0.12, a, px) * (box1(w.w, w.w + 0.22, b, py) + box1(w.z - 0.12, w.z, b, py)) * use * (shop ? 0.0 : 1.0); wall = mix(wall, vec3(0.50, 0.46, 0.39), lintel * 0.85);
  } else if (glassy) { wall = mix(vec3(0.10, 0.13, 0.15), vec3(0.16, 0.20, 0.21), h1); rough = 0.25; }
  else if (slab) {
    wall = h2 < 0.35 ? vec3(0.42, 0.38, 0.31) : h2 < 0.65 ? vec3(0.34, 0.34, 0.33) : h2 < 0.85 ? vec3(0.27, 0.20, 0.155) : vec3(0.50, 0.48, 0.44); wall *= 0.86 + 0.2 * noise2(vec2(q.x * 2.2, q.y * 0.22) + seed) + 0.08 * noise2(q * 26.0) * fine;
    wall *= 1.0 - 0.45 * (1.0 - box1(0.02, wide - 0.02, a, px)) * fine - 0.4 * (1.0 - box1(0.02, tall, b, py)) * fine;
  } else {
    vec2 st = q / vec2(0.85, 0.38); st.x += 0.5 * mod(floor(st.y), 2.0); vec2 sf1 = fract(st); float seam = 1.0 - box1(0.02, 0.98, sf1.x, px / 0.85) * box1(0.04, 0.96, sf1.y, py / 0.38);
    wall = (h1 < 0.7 ? vec3(0.46, 0.39, 0.28) : vec3(0.42, 0.41, 0.38)) * (0.84 + 0.3 * mix(0.5, hash2(floor(st)), mid1)); wall *= 1.0 - 0.45 * seam * fine;
  }
  wall = mix(wall, vPaint.rgb * (0.8 + 0.4 * smoothstep(0.0, 0.5, dot(wall, vec3(0.333)))), vPaint.a);
  wall *= 0.90 + 0.16 * spread; wall *= 1.0 - 0.30 * smoothstep(0.9, 0.0, q.y - vFoot.x) * (0.5 + 0.5 * noise2(vec2(q.x * 1.7, 2.0)));
  vec3 trim = home ? vec3(0.62, 0.61, 0.57) : slab || glassy ? vec3(0.09, 0.09, 0.09) : h2 < 0.5 ? vec3(0.09, 0.10, 0.10) : vec3(0.40, 0.37, 0.31);
  if (crown && !home) wall = glassy ? wall : mix(wall, vec3(0.40, 0.37, 0.32), 0.7) * (1.0 - 0.45 * box1(top - 0.70, top - 0.60, q.y, py) - 0.3 * box1(top - 0.12, top - 0.06, q.y, py));
  if (shop && !glassy) { wall = mix(wall, vec3(0.30, 0.28, 0.25), 0.55 * h2); vec3 plinth = vec3(0.34, 0.32, 0.29) * (0.88 + 0.2 * noise2(vec2(q.x * 3.0, q.y * 9.0))); wall = mix(wall, plinth, 1.0 - smoothstep(0.02, 0.04, b)); }
  Skin k; k.glow = vec3(0.0);
  float reveal = hole - pane; vec3 side = mix(wall, trim, 0.25) * (slip.y * deep > 0.0 && g.y > w.w ? 0.42 : 0.62); vec3 col = mix(wall, side, reveal);
  float cells = home ? 2.0 : glassy ? 1.0 : shop ? 3.0 : slab ? 2.0 : 2.0, gw = w.y - w.x, gx = fract((g.x - w.x) / gw * cells) * gw / cells, bar = 1.0 - box1(0.035, gw / cells - 0.035, gx, px) * box1(w.z + 0.05, w.w - 0.05, g.y, py); if (home || row || civic) bar = max(bar, box1(0.5 * (w.z + w.w) - 0.03, 0.5 * (w.z + w.w) + 0.03, g.y, py)); if (shop) bar = max(bar, box1(w.w - 0.62, w.w - 0.56, g.y, py)); bar *= pane * (1.0 - smoothstep(0.05, 0.16, wide1));
  float deepRoom = shop ? 7.0 : 4.0; vec3 d = ray + vec3(equal(ray, vec3(0.0))) * 1e-4, lo = vec3(0.0, 0.0, -deepRoom), hi = vec3(wide, tall - 0.15, 0.01), p0 = vec3(clamp(g, vec2(0.01), vec2(wide - 0.01, tall - 0.16)), 0.0), t3 = (mix(lo, hi, step(0.0, d)) - p0) / d; float far1 = min(t3.x, min(t3.y, t3.z)); vec3 e = p0 + d * far1;
  float one = hash2(vec2(bay, level) + seed), kept = shop ? codeOf(vFoot.y) : 0.0, open1 = shop ? openNow(kept, hash1(partOf(vFoot.y) + kept + floor(seed))) : 1.0, dark1 = 1.0 - (home ? 0.62 * uLit[1] : 0.62 * uLit[0]), lamp = shop ? (kept > 11.5 ? 1.0 : step(0.2, one)) * open1 : step(dark1, one); vec3 room = mix(vec3(0.20, 0.18, 0.155), vec3(0.34, 0.31, 0.27), one);
  if (shop && pane > 0.0) room = shopRoom(kept, vec2(q.x + g.x - a + partOf(vFoot.y) * 37.0, g.y), d, tall - 0.15, floor(seed * 7.0) + kept, wide1, old);
  else if (far1 == t3.y) room = d.y > 0.0 ? room * 0.8 + lamp * vec3(1.0, 0.92, 0.78) * box1(0.35, 0.65, fract(e.x / 1.4), 0.06) * box1(0.2, 0.8, fract(e.z / 1.6), 0.06) : room * 0.45;
  else if (hash2(floor(vec2((far1 == t3.x ? e.z : e.x) * 1.8, e.y * 1.6)) + seed + bay) > 0.55 && e.y < 2.2) room *= mix(vec3(0.45, 0.30, 0.22), vec3(0.9, 0.85, 0.7), hash2(floor(vec2((far1 == t3.x ? e.z : e.x) * 1.8, e.y * 1.6)) + 5.0));
  room *= mix(0.35 + 0.65 * lamp, lamp * 1.7 + 0.015, uNight); room = mix(room, room * vec3(1.25, 0.95, 0.62), uNight); if (!shop && !(door && !leafy1) && (one > 0.42 || lived && low1) && !glassy) room = mix(room, vec3(0.44, 0.42, 0.37) * mix(vec3(1.0), vec3(1.0, 0.78, 0.5) * (lamp * 0.85 + 0.015), uNight), smoothstep(0.0, 0.02, g.y - (w.w - (w.w - w.z) * (0.2 + 0.6 * fract(one * 7.0)))));
  vec3 mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); mirror.xy += (hash2(vec2(bay, level) + seed + 2.0) - 0.5) * 0.035; float fres = (glassy ? 0.42 : 0.16) + 0.6 * pow(1.0 - clamp(-ray.z, 0.0, 1.0), 4.0); vec3 seen = skyIn(normalize(mirror), seed);
  vec3 dark = mix(vec3(0.045, 0.055, 0.06), vec3(0.16, 0.18, 0.19), one), burst = vec3(0.0);
  if (uBroken > 0.5 && pane > 0.0 && !leafy1) { burst = shatter(g - vec2(a, b)); if (abs(burst.z) > 0.0) seen = skyIn(normalize(mirror + vec3(burst.z, burst.z * 0.7, 0.0) * 0.5), seed); fres *= 1.0 - burst.x; room *= 1.0 - 0.55 * burst.x; }
  col = mix(col, dark * 0.25, pane); k.glow = pane * (1.0 - bar) * (room * (glassy ? 0.35 : 0.55) * (1.0 - fres) + seen * fres * 0.85);
  if (glassy && !low1 && !crown) { float sp = 1.0 - box1(w.z, w.w, b, py); k.glow += sp * mid1 * seen * 0.16; }
  if (mid1 < 1.0 && !crown) { float share1 = clamp((w.y - w.x) * (w.w - w.z) / (wide * tall), 0.0, 0.9) * step(1.7, len); col = mix(col, wall * (1.0 - share1) + share1 * dark * 0.4, 1.0 - mid1); k.glow += (1.0 - mid1) * share1 * seen * (glassy ? 0.45 : 0.22);
    if (uNight > 0.0) { float l1 = max(0.0, log2(wide1 * 2.2 / min(wide, tall))), l0 = exp2(floor(l1)), least = shop ? mix(1.01, 0.1, open1) : dark1; vec2 at1 = vec2(bay, level); k.glow += (1.0 - mid1) * uNight * share1 * mix(step(least, hash2(floor(at1 / l0) + seed)), step(least, hash2(floor(at1 / l0 / 2.0) + seed)), fract(l1)) * (glassy ? vec3(0.11, 0.078, 0.045) : vec3(0.205, 0.165, 0.12)); } }
  if (!shop) k.glow = neonPane(k.glow, fract(one * 13.7)); k.glow = flameLit(k.glow, old); col = mix(col, trim, bar); if (leafy1) { float leaf1 = box1(w.x + 0.05, w.y - 0.05, g.x, px) * box1(0.1, 2.1, g.y, py) * pane; col = mix(col, h3 < 0.5 ? vec3(0.22, 0.05, 0.04) : vec3(0.05, 0.11, 0.10), leaf1); k.glow *= 1.0 - leaf1; }
  k.glow += burst.y * pane * (1.0 - bar) * vec3(0.50, 0.56, 0.57) * mix(1.0, 0.12, uNight); k.col = based(col, q); k.rough = mix(rough, mix(0.2, 0.95, burst.x), pane * (1.0 - bar)); return k;
}
Skin timber(vec2 q, float len, float top, float seed, vec3 ray, float old) {
  float first = 4.1, storey = 3.3, line = vFoot.x + first, up = q.y < line ? (q.y - vFoot.x) / first : fract((q.y - first) / storey), level = q.y < line ? 0.0 : floor((q.y - first) / storey) + 1.0, tall = q.y < line ? first : storey; bool cut = q.y >= line && first + (level - 1.0) * storey < line - 0.8;
  float n = max(1.0, floor(len / (3.0 + 1.3 * hash1(seed + 1.0)) + 0.5)), wide = len / n, s = q.x / wide, bay = floor(s), a = fract(s) * wide, b = up * tall; bay += partOf(vFoot.y) * 13.0;
  float px = fwidth(q.x) + 0.004, py = fwidth(q.y) + 0.004, fine = 1.0 - smoothstep(0.02, 0.10, max(px, py)), mid1 = 1.0 - smoothstep(0.25, 0.9, max(px, py));
  float plots = len > 17.0 ? max(1.0, floor(len / 12.5 + 0.5)) : 1.0, plot = min(plots - 1.0, floor(q.x / len * plots)), kind = hash2(vec2(bay, level) + seed);
  int style1 = int(mod(floor(seed + 0.0005) + (plot > plots - 1.5 ? 0.0 : plot) * 5.0, uStyles)); float w = uTimber[style1];
  vec3 wood = w < 0.5 ? vec3(0.52, 0.30, 0.13) : w < 1.5 ? vec3(0.40, 0.20, 0.10) : w < 2.5 ? vec3(0.58, 0.44, 0.27) : w < 3.5 ? vec3(0.36, 0.33, 0.29) : w < 4.5 ? vec3(0.115, 0.092, 0.075) : vec3(0.33, 0.085, 0.05);
  wood = mix(wood, vPaint.rgb, vPaint.a);
  float grain = noise2(vec2(q.x * 1.3, q.y * 14.0) + seed) * 0.6 + noise2(vec2(q.x * 4.0, q.y * 60.0)) * 0.4 * fine;
  vec3 post = wood * (0.72 + 0.4 * grain), slat = wood * 1.12 * (0.72 + 0.35 * grain);
  slat *= 1.0 - 0.5 * fine * (1.0 - box1(0.012, 0.088, mod(a, 0.1), px));
  bool shop = q.y < line;
  float pw = 0.13, bh = shop ? 0.42 : 0.30;
  float inside = box1(pw, wide - pw, a, px) * box1(shop ? 0.12 : 0.05, tall - bh, b, py);
  bool open = !cut && (shop ? kind < 0.86 : kind < 0.66);
  float l0 = shop ? 0.5 : 0.14, sill = shop ? 0.55 : (kind < 0.33 ? 0.12 : 0.85);
  float glass = open ? box1(pw + 0.1, wide - pw - 0.1, a, px) * box1(sill, tall - bh - 0.12, b, py) : 0.0;
  float part = floor(wide / 1.25) + 1.0, mull = abs(fract(a / wide * part) - 0.5) * wide / part;
  glass *= mix(1.0, 1.0 - (1.0 - smoothstep(0.035 - px, 0.035 + px, wide / part * 0.5 - mull)), mid1);
  if (shop) glass *= 1.0 - box1(2.62, 2.70, b, py) * mid1;
  vec3 col = mix(post, slat, inside);
  float lit = hash2(vec2(bay * 3.1, level * 7.7) + seed), depth = b / tall;
  vec3 room = mix(vec3(0.36, 0.21, 0.10), vec3(0.62, 0.42, 0.22), depth) * (0.35 + 0.75 * lit);
  float near1 = ray.z < 0.0 ? glass * (1.0 - smoothstep(0.10, 0.28, max(px, py))) : 0.0; vec3 seen = vec3(0.0); float fres = 0.0;
  room *= mix(0.85, 0.55 + 0.6 * noise2(vec2(q.x * 2.3 + level * 9.0, q.y * 1.7)), 0.4);
  if (near1 > 0.0) { float kept = shop ? inDream(codeOf(vFoot.y)) : (lit > 0.45 ? 4.0 : 32.0) + floor(hash1(seed + level * 3.0) * 3.99);
    room = mix(room, shopRoom(kept, vec2(q.x + partOf(vFoot.y) * 37.0 + level * 11.0, b), ray, tall - bh, floor(seed * 7.0) + kept + level, max(px, py), old) * vec3(1.18, 0.98, 0.76) * (shop ? 1.15 : 0.55 + 0.7 * lit), near1);
    vec3 mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); mirror.xy += (vec2(kind, lit) - 0.5) * 0.035; fres = (0.12 + 0.6 * pow(1.0 - clamp(-ray.z, 0.0, 1.0), 4.0)) * near1; seen = skyIn(normalize(mirror), seed); }
  if (!shop) room = mix(room, vec3(0.55, 0.50, 0.42), 0.5 * step(0.62, lit) * box1(0.0, 0.32 + 0.2 * kind, a / wide, 0.02));
  col = mix(col, room * 0.5, glass);
  float shade = 1.0 - 0.45 * smoothstep(0.5, 0.0, tall - bh - b) * inside - 0.25 * smoothstep(0.25, 0.0, a - pw) * inside;
  col *= shade;
  col *= 1.0 - 0.35 * box1(tall - 0.06, tall + 0.02, b, py);
  float bed = hash2(vec2(bay, level + 40.0) + seed), leafy = 0.0;
  float hang = noise2(vec2(q.x * 3.1, level * 13.0) + seed) * 0.9 + noise2(vec2(q.x * 11.0, level * 3.0)) * 0.35;
  if (!shop && bed < 0.62) leafy = 1.0 - smoothstep(-0.04, 0.04, b - 0.30 - 0.55 * hang); float boxes = leafy, wild = 0.0;
  float bed2 = hash2(vec2(bay, level + 41.0) + seed);
  if (bed2 < 0.62) wild = max(wild, smoothstep(-0.04, 0.04, b - (tall - 0.12 - 0.85 * hang * hang)));
  if (hash1(seed + bay * 1.7) < 0.14) wild = max(wild, smoothstep(0.42, 0.52, fbm(q * 1.4 + seed)) * smoothstep(top * 0.95, top * 0.4, q.y));
  wild *= stems(q, seed + bay, px); leafy = max(boxes, wild);
  float tuft = noise2(q * 9.0 + seed) * 0.6 + noise2(q * 23.0) * 0.4 * fine + 0.2 * (1.0 - fine);
  vec3 leaf = mix(vec3(0.05, 0.12, 0.03), vec3(0.24, 0.36, 0.09), tuft), petal = vec3(0.62, 0.20, 0.24); float bloom = step(0.83, noise2(q * 7.0 + 31.0)) * step(0.6, hash1(seed + bay)) * fine; leaf = wild > boxes ? vined(leaf, petal, bloom, q, seed + bay) : boxed(leaf, petal, bloom, q, seed + bay);
  col = mix(col, leaf, leafy * mid1 + leafy * 0.7 * (1.0 - mid1));
  if (q.y > top - 0.34) col = post * 0.8;
  if (shop && b > tall - bh && kind < 0.86 && len > 3.0) { vec3 paint = hash2(vec2(bay, seed)) < 0.5 ? vec3(0.08, 0.20, 0.17) : vec3(0.42, 0.13, 0.08); col = mix(post, paint, 0.0); }
  Skin k; k.col = based(col, q); k.rough = mix(0.78, 0.08, glass * (1.0 - leafy)); k.glow = glass * (1.0 - leafy) * (room * (shop ? 0.55 * mix(1.0, 0.10, uNight * (1.0 - openNow(codeOf(vFoot.y), hash1(partOf(vFoot.y) + codeOf(vFoot.y) + floor(seed))))) : 0.30 * mix(step(1.0 - 0.72 * uLit[1], lit), 1.0, near1 * (1.0 - uNight))) * (1.0 + 0.7 * uNight) * (1.0 - fres) + seen * fres * 0.85); return k;
}`;
