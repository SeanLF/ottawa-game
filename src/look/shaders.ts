import { facade, shared } from "../facade.glsl.js";

export const WIDE = 2048, STEP = 4, LAYERS = 8, EDGE = 32;
const CURVE = 5 / 7, number = (n: number) => n.toFixed(6);
/** Probe heights above the street: 0.4, 1.7, 3.8, 7, 13, 22, 37 and 62 m. */
export const levels = `float levelOf(float above) { return log2(max(above - 0.4, 0.0) * 0.5 + 1.0) / ${number(CURVE)}; }
float aboveOf(float level) { return 2.0 * (exp2(level * ${number(CURVE)}) - 1.0) + 0.4; }`;
export const vertex = "in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
const top = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
uniform vec2 uCorner; uniform vec2 uFrom; uniform float uDream; uniform float uNight; uniform vec4 uSeason; uniform vec3 uSun; uniform sampler2D uLand; uniform sampler2D uTall;
${shared}
${levels}
float land(vec2 p) { return textureLod(uLand, p / ${WIDE}.0, 0.0).r; }
vec4 tall(vec2 p) { return textureLod(uTall, p / ${WIDE}.0, 0.0) * 255.0; }
float roof(float h) { return mix(h, low(h), uDream); }
float leafy(vec4 h) { return max(h.b, h.a * uDream) / 210.0 * (1.0 - 0.72 * uSeason.w); }`;

/** Flat paint of the ground, the roofs and the walls, taken from the air photo and from the facade shader itself seen from far away. */
export const paint = `${top.replace("uniform vec2 uCorner;", "float wideOf(float v) { return 4.0; } vec2 vFoot = vec2(0.0); vec4 vPaint = vec4(0.0); uniform vec2 uCorner;")}
${facade.replaceAll("fwidth(", "wideOf(")}
layout(location = 0) out vec4 ground; layout(location = 1) out vec4 wall;
uniform sampler2D uAir; uniform float uHave; uniform float uLod; uniform sampler2D uWho;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy - uFrom); vec2 uv = (vec2(at) + 0.5) / 64.0; vec4 who = texelFetch(uWho, at, 0); vec3 photo = textureLod(uAir, uv, uLod).rgb;
  photo = mix(vec3(0.22), pow(photo, vec3(0.75)) * 0.75, uHave); photo = mix(photo, vec3(0.26, 0.27, 0.13), uDream * 0.6);
  ground = vec4(photo, min(who.a, 1.0));
  vec3 c = vec3(0.36, 0.32, 0.25); if (who.g > -0.5) c = mix(today(vec2(who.r * 3.1, who.b * 0.5), 20.0, max(who.b, 3.0), who.r, floor(who.g + 0.5), vec3(0.0, 0.0, -1.0)).col, vec3(0.34, 0.22, 0.12), uDream);
  wall = vec4(clamp(c * 1.25 + 0.02, 0.0, 0.8), who.g > 1.5 && who.g < 2.5 ? 0.55 : 0.3);
}`;

/** For every square metre: below which height the sun is hidden, by houses and hills (r) and by leaves (g). */
export const sunset = `${top}
layout(location = 0) out vec4 done;
void main() {
  vec2 at = uCorner + gl_FragCoord.xy - uFrom, way = normalize(uSun.xy); float slope = uSun.z / max(length(uSun.xy), 1e-3), hard = -99.0, soft = -99.0, t = 1.5;
  for (int k = 0; k < 72 && t * slope < 150.0; k += 1) {
    vec2 p = at + way * t; float g = land(p); vec4 h = tall(p);
    hard = max(hard, g + roof(h.r) - t * slope); if (h.g > 0.0 && leafy(h) > 0.2) soft = max(soft, g + h.g * 0.9 - t * slope);
    t += max(0.8, t * 0.045);
  }
  done = vec4(hard, soft, 0.0, 1.0);
}`;

/** Light arriving at one probe from every side: open sky, or whatever the ray meets, lit by the sun and by what the last round found there. */
export const trace = (rays: number) => `${top}
layout(location = 0) out vec4 A; layout(location = 1) out vec4 B; layout(location = 2) out vec4 C;
uniform sampler2D uGround; uniform sampler2D uWall; uniform sampler2D uSunset; uniform sampler3D uV0; uniform sampler3D uV1; uniform sampler3D uV2;
uniform vec3 uSunlight; uniform vec3 uTop; uniform vec3 uHaze; uniform vec3 uLamp; uniform float uCeiling;
vec3 heaven(vec3 d) { return d.z < 0.0 ? uHaze * 0.35 : mix(uHaze, uTop, pow(d.z, 0.55)); }
vec3 around1(vec3 p, vec3 n) {
  vec3 q = vec3(p.xy / ${WIDE}.0, (levelOf(p.z - land(p.xy)) + 0.5) / ${LAYERS}.0); vec4 a = textureLod(uV0, q, 0.0), b = textureLod(uV1, q, 0.0), c = textureLod(uV2, q, 0.0);
  return max(a.rgb + 0.6667 * (vec3(a.a, b.rg) * n.x + vec3(b.ba, c.r) * n.y + c.gba * n.z), vec3(0.0));
}
vec3 lit(vec3 p, vec3 n, vec3 paint) {
  float face = max(dot(n, uSun), 0.0); if (face > 0.0) { vec2 s = textureLod(uSunset, p.xy / ${WIDE}.0, 0.0).rg; face *= smoothstep(s.r - 0.4, s.r + 0.6, p.z + 0.6) * mix(0.3, 1.0, smoothstep(s.g - 1.0, s.g + 1.0, p.z)); }
  return paint * (uSunlight * face + around1(p, n));
}
vec3 meet(vec3 o, vec3 d) {
  float t = 0.5, through = 1.0, pace = 0.0; vec3 got = vec3(0.0), was = o;
  for (int k = 0; k < 44; k += 1) {
    vec3 p = o + d * t; if (p.z > uCeiling) break;
    vec4 h = tall(p.xy); float g = land(p.xy), house = roof(h.r);
    if (p.z < g + house) {
      vec3 c, n = vec3(0.0, 0.0, 1.0);
      if (house > 0.5 && was.z < g + house) {
        vec2 slope1 = vec2(tall(p.xy + vec2(1.5, 0.0)).r - tall(p.xy - vec2(1.5, 0.0)).r, tall(p.xy + vec2(0.0, 1.5)).r - tall(p.xy - vec2(0.0, 1.5)).r); n = vec3(length(slope1) > 0.5 ? -normalize(slope1) : -normalize(d.xy + 1e-5), 0.0);
        vec4 w = textureLod(uWall, p.xy / ${WIDE}.0, 0.0); vec3 at = vec3(was.xy + n.xy * 0.8, max(p.z, land(was.xy) + 0.3));
        c = lit(at, n, w.rgb) + uLamp * w.a * 0.10 * step(0.35, hash2(floor(at.xy / 4.0) + floor(at.z / 3.4)));
      } else {
        vec4 w = textureLod(uGround, p.xy / ${WIDE}.0, 0.0); vec3 paint = mix(w.rgb, vec3(0.70, 0.74, 0.80), uSeason.x * 0.75);
        c = lit(vec3(p.xy, g + house + 0.3), n, paint) + uLamp * w.a * 0.42 * step(house, 0.5);
      }
      return got + through * c;
    }
    float crown = g + h.g; if (h.g > 0.0 && p.z < crown && p.z > g + h.g * 0.3) {
      float lost = 1.0 - exp(-pace * 0.30 * leafy(h)); vec3 leaf = mix(vec3(0.10, 0.16, 0.045), vec3(0.24, 0.12, 0.03), uSeason.y);
      got += through * lost * leaf * (uSunlight * 0.45 * smoothstep(textureLod(uSunset, p.xy / ${WIDE}.0, 0.0).r - 1.0, textureLod(uSunset, p.xy / ${WIDE}.0, 0.0).r + 1.0, p.z) + around1(p, vec3(0.0, 0.0, 1.0))); through *= 1.0 - lost; if (through < 0.04) return got;
    }
    was = p; pace = max(0.8, t * 0.10); t += pace;
  }
  return got + through * heaven(d);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float above = aboveOf(float(px.x / ${EDGE})); vec2 at = uCorner + (vec2(px.x % ${EDGE}, px.y) + 0.5) * ${STEP}.0; float z = land(at) + above;
  if (roof(tall(at).r) > above) {
    float best = 99.0; vec2 to = at;
    for (int r = 0; r < 5 && best > 90.0; r += 1) for (int k = 0; k < 8; k += 1) { float a = float(k) * 0.7854, l = 2.5 + float(r * r) * 1.0 + float(r) * 1.5; vec2 p = at + l * vec2(cos(a), sin(a)); if (roof(tall(p).r) <= above && l < best) { best = l; to = p + vec2(cos(a), sin(a)) * 0.8; } }
    at = to;
  }
  vec3 o = vec3(at, z), sum = vec3(0.0), x = vec3(0.0), y = vec3(0.0), up = vec3(0.0);
  for (int k = 0; k < ${rays}; k += 1) { float u = (float(k) + 0.5) / ${rays}.0 * 2.0 - 1.0, a = float(k) * 2.399963, r = sqrt(1.0 - u * u); vec3 d = vec3(r * cos(a), r * sin(a), u), c = meet(o, d); sum += c; x += c * d.x; y += c * d.y; up += c * d.z; }
  sum /= ${rays}.0; x *= 3.0 / ${rays}.0; y *= 3.0 / ${rays}.0; up *= 3.0 / ${rays}.0;
  A = vec4(sum, x.r); B = vec4(x.gb, y.rg); C = vec4(y.b, up);
}`;

/** What the eye sees ahead: street and walls at 32 spots, as light arriving there. Red is the brightness over four, green says the spot counts. */
export const gaze = `${top}
layout(location = 0) out vec4 done; uniform sampler2D uSunset; uniform sampler3D uV0; uniform sampler3D uV1; uniform sampler3D uV2; uniform vec3 uSunlight; uniform vec4 uEye;
float seen(vec3 p, vec3 n) {
  vec3 q = vec3(p.xy / ${WIDE}.0, (levelOf(p.z - land(p.xy)) + 0.5) / ${LAYERS}.0); vec4 a = textureLod(uV0, q, 0.0), b = textureLod(uV1, q, 0.0), c = textureLod(uV2, q, 0.0); vec2 s = textureLod(uSunset, p.xy / ${WIDE}.0, 0.0).rg;
  vec3 e = max(a.rgb + 0.6667 * (vec3(a.a, b.rg) * n.x + vec3(b.ba, c.r) * n.y + c.gba * n.z), vec3(0.0)) + uSunlight * max(dot(n, uSun), 0.0) * smoothstep(s.r - 0.4, s.r + 0.6, p.z + 0.4) * mix(0.35, 1.0, smoothstep(s.g - 1.0, s.g + 1.0, p.z)); return dot(e, vec3(0.2126, 0.7152, 0.0722));
}
void main() {
  vec2 px = gl_FragCoord.xy - 0.5; float turn = uEye.w + (px.x / 7.0 - 0.5) * 1.3, far = 4.0 * pow(2.6, px.y); vec2 way = vec2(cos(turn), sin(turn)), at = uEye.xy + way * far; float open = step(roof(tall(at).r), 0.5), g = land(at);
  done = vec4((seen(vec3(at, g + 0.3), vec3(0.0, 0.0, 1.0)) * 0.6 + seen(vec3(at, g + 4.0), vec3(-way, 0.0)) * 0.4) * 0.25, open, 0.0, 1.0);
}`;

/** Puts one layer of a finished block into the volume; before anything is traced, an open sky dimmed by half. */
export const store = `precision highp float; precision highp int; precision highp sampler2D;
layout(location = 0) out vec4 A; layout(location = 1) out vec4 B; layout(location = 2) out vec4 C;
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC; uniform vec2 uFrom; uniform int uLayer; uniform float uPlain; uniform vec3 uTop; uniform vec3 uHaze;
void main() {
  if (uPlain > 0.5) { vec3 c = mix(uHaze, uTop, 0.6) * 0.36; A = vec4(c, 0.0); B = vec4(0.0); C = vec4(0.0, c * 0.9); return; }
  ivec2 at = ivec2(gl_FragCoord.xy - uFrom) + ivec2(uLayer * ${EDGE}, 0); A = texelFetch(uA, at, 0); B = texelFetch(uB, at, 0); C = texelFetch(uC, at, 0);
}`;
