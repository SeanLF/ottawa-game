import { AISLE, BACK, CAB, CLEAR, DEEP, FLOOR, PITCH, POLES, SEATS, TOP, WALL, WIDE } from "./seats";

const f = (n: number): string => n.toFixed(4);
export const head = `
uniform float uLeaf; attribute vec4 _part; attribute vec4 own; attribute vec4 lamp; attribute vec2 self;
vec2 spun(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 moved(vec3 p, float solid) {
  float code = floor(_part.x + 0.5);
  if (code > 0.5 && code < 2.5) { vec3 mid = vec3(_part.w, _part.y, _part.z) * solid, q = p - mid; q.yz = spun(q.yz, own.x); if (code > 1.5) q.zx = spun(q.zx, own.y); return q + mid; }
  if (code > 2.5 && code < 3.5) { float side = p.x < 0.0 ? 1.0 : -1.0, wide = max(0.0, own.z * side); return p + solid * vec3(-0.07 * side * smoothstep(0.0, 0.25, wide), 0.0, _part.y * _part.z * smoothstep(0.1, 1.0, wide)); }
  if (uLeaf > 0.5) p.y = min(p.y, 3.66);
  if (code > 4.5) { p.zx = spun(p.zx, own.w * _part.y); return p; }
  return p;
}`;
export const varyings =
  "varying vec3 vAt; varying vec3 vEye; varying vec4 vSign; varying vec4 vLamp; varying vec2 vSelf;";
export const livery = `vec3 livery(vec3 p, vec2 span) {
  float q = span.x - p.z, edge = max(1.0 - 0.44 * smoothstep(0.7, 3.6, q), 0.56 + 2.7 * pow(smoothstep(span.y - 6.2, span.y + 0.4, q), 1.5)), w = fwidth(p.y - edge) + 0.004, red = 1.0 - smoothstep(-w, w, p.y - edge), line = smoothstep(-w, w, p.y - edge - 0.07) * (1.0 - smoothstep(-w, w, p.y - edge - 0.115));
  return mix(vec3(0.80, 0.81, 0.80), vec3(0.56, 0.018, 0.014), max(red, line));
}
`;
export const paint = `
uniform vec2 uRoom; uniform vec2 uDoors; uniform vec2 uLong; uniform mat4 projectionMatrix; uniform sampler2D uBlind; uniform vec2 uCells; uniform vec2 uDots; uniform float uT; uniform float uLeaf;
float toss(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float is(float kind, float what) { return step(abs(kind - what), 0.03); }
vec3 coat(float who) { return (0.03 + 0.20 * pow(toss(vec2(who, 1.0)), 2.0)) * mix(vec3(0.62, 0.74, 1.0), vec3(1.0, 0.74, 0.52), toss(vec2(who, 2.0))) + vec3(0.20, 0.0, 0.01) * step(0.9, toss(vec2(who, 4.0))); }
${livery}
vec3 leafy(vec3 c, vec3 p) {
  if (c.r > 0.3 && c.g < 0.1) return mix(vec3(0.010, 0.085, 0.055), vec3(0.62, 0.27, 0.035), step(1.317, abs(p.x)));
  if (min(c.r, min(c.g, c.b)) < 0.55) return c;
  if (p.y < 1.12) { float slat = fract(p.y / 0.124), one = floor(p.y / 0.124); return mix(vec3(0.26, 0.105, 0.032), vec3(0.37, 0.165, 0.058), fract(one * 0.37)) * (0.82 + 0.3 * toss(floor(vec2(p.z * 6.0, p.y * 60.0)))) * (1.0 - 0.6 * step(slat, 0.10)); }
  if (p.y > 3.34) { vec2 cell = fract(p.xz * vec2(1.6, 1.0)); return abs(p.x) < 0.84 ? mix(vec3(0.010, 0.022, 0.055), vec3(0.16, 0.18, 0.20), step(cell.x, 0.04) + step(cell.y, 0.03)) : vec3(0.05, 0.11, 0.03); }
  return c * vec3(1.0, 0.93, 0.78);
}
vec3 seatColour(vec3 at) { return mix(vec3(0.05, 0.09, 0.17), vec3(0.03, 0.05, 0.10), step(${f(BACK - 0.12)}, at.y)); }
bool seated(float row, float x) { float z = row * ${f(PITCH)} + ${f(DEEP / 2)}; return abs(x) > ${f(AISLE)} && abs(x) < ${f(WALL)} && abs(abs(abs(x) - ${f((SEATS[0] + SEATS[1]) / 2)}) - ${f((SEATS[1] - SEATS[0]) / 2)}) < ${f(WIDE / 2)} && z > uRoom.y + ${f(0.15 + DEEP / 2)} && z < uRoom.x - (uLong.x < 5.0 ? ${f(CAB.back)} : 0.35) && min(abs(z - uDoors.x), abs(z - uDoors.y)) > ${f(CLEAR)}; }
float pole(vec3 p, vec3 d, vec2 at) { vec2 o = p.xz - at; float a = dot(d.xz, d.xz), b = dot(o, d.xz), q = b * b - a * (dot(o, o) - 0.00031); return q < 0.0 ? 99.0 : (-b - sqrt(q)) / a; }
vec4 cabin(vec3 p, vec3 d, float lit) {
  d += vec3(equal(d, vec3(0.0))) * 1e-4; vec3 lo = vec3(-1.2, ${f(FLOOR)}, uRoom.y), hi = vec3(1.2, 2.62, uRoom.x + 0.35), gate = (mix(hi, lo, step(0.0, d)) - p) / d; float into = clamp(max(gate.x, max(gate.y, gate.z)), 0.0, 0.5); p = clamp(p + d * into, lo + 0.002, hi - 0.002);
  vec3 t3 = (mix(lo, hi, step(0.0, d)) - p) / d; float t = min(t3.x, min(t3.y, t3.z)), g; vec3 e = p + d * t, c, h; bool nose = uLong.x < 5.0, real = vSelf.y < 0.0;
  if (t == t3.y) { float strip = step(0.5, abs(e.x)) * step(abs(e.x), 0.72); c = d.y > 0.0 ? mix(vec3(0.46), vec3(1.7, 1.62, 1.45), strip * lit) : vec3(0.075, 0.08, 0.09); }
  else if (t == t3.x) { float pane = step(1.1, e.y) * step(e.y, 2.36) * step(0.06, abs(fract(e.z / 1.42) - 0.5) * 1.42); c = mix(vec3(0.36, 0.37, 0.38), mix(vec3(0.012, 0.016, 0.024), vec3(0.62, 0.68, 0.72), 1.0 - uNight), pane); }
  else c = vec3(0.24, 0.25, 0.26);
  g = (${f(TOP)} - p.y) / d.y; h = p + d * g; if (g > 0.0 && g < t && fract(h.z / ${f(PITCH)}) * ${f(PITCH)} < ${f(DEEP)} && seated(floor(h.z / ${f(PITCH)}), h.x)) { t = g; c = seatColour(h) * (d.y < 0.0 ? 1.15 : 0.4); }
  float way = d.z > 0.0 ? 1.0 : -1.0, first = floor(p.z / ${f(PITCH)});
  for (float k = 0.0; k < 8.0; k += 1.0) {
    float row = first + way * k, z = row * ${f(PITCH)};
    g = (z + ${f(DEEP)} - p.z) / d.z; h = p + d * g; if (g > 0.0 && g < t && h.y > ${f(TOP - 0.1)} && h.y < ${f(TOP)} && seated(row, h.x)) { t = g; c = seatColour(h) * 0.8; }
    for (float s = -1.0; s < 1.5; s += 2.0) if (seated(row, s * ${f(SEATS[0])})) { vec3 lo2 = vec3(s * 0.7 - ${f((WALL - AISLE) / 2)}, ${f(TOP - 0.1)}, z - 0.12), hi2 = vec3(s * 0.7 + ${f((WALL - AISLE) / 2)}, ${f(BACK)}, z), o = vec3(p.xy, p.z + 0.14 * (p.y - ${f(TOP)})), w = vec3(d.xy, d.z + 0.14 * d.y), a = (lo2 - o) / w, b = (hi2 - o) / w, c1 = min(a, b), c2 = max(a, b); g = max(c1.x, max(c1.y, c1.z)); if (g > 0.0 && g < t && g < min(c2.x, min(c2.y, c2.z))) { t = g; h = p + d * g; c = seatColour(h) * (g == c1.z ? 1.0 - 0.7 * step(abs(abs(h.x) - 0.7), 0.012) : g == c1.y ? 1.3 : 0.7); } }
    if (real) continue;
    g = (z + ${f(TOP * 0.14)} - p.z - 0.14 * p.y) / (d.z + 0.14 * d.y); h = p + d * g; if (g < 0.0 || g > t + 0.02 || !seated(row, h.x)) continue;
    float col = sign(h.x) * (abs(h.x) > ${f((SEATS[0] + SEATS[1]) / 2)} ? 2.0 : 1.0), x = abs(h.x) - (abs(col) > 1.5 ? ${f(SEATS[1])} : ${f(SEATS[0])}), who = toss(vec2(row + 31.0, col + 7.0) + vSelf.x * 13.0);
    bool here = who < vSelf.y; vec2 face = vec2(x, (h.y - 1.62) * 0.82) / 0.105, body = vec2(x / 0.215, (h.y - 1.16) / 0.36);
    if (here && dot(face, face) < 1.0) { t = g; c = h.y > 1.66 || way > 0.0 ? mix(vec3(0.035, 0.025, 0.02), vec3(0.22, 0.14, 0.07), toss(vec2(who, 3.0)) * 0.8) : mix(vec3(0.16, 0.09, 0.06), vec3(0.52, 0.36, 0.28), toss(vec2(who, 9.0))); }
    else if (here && dot(body, body) < 1.0 && (way < 0.0 || h.y > ${f(BACK)})) { t = min(t, g); c = coat(who); }
  }
  for (int k = 0; k < 4; k += 1) { g = pole(p, d, vec2(k % 2 == 0 ? ${f(-POLES)} : ${f(POLES)}, (k < 2 ? uDoors.x : uDoors.y) - ${f(CLEAR)})); if (g > 0.0 && g < t) { t = g; c = vec3(0.62, 0.42, 0.04); } }
  if (nose) {
    vec3 cab = vec3(${CAB.wheel.map(f).join()}), tilt = vec3(0.0, 0.8660, -0.5);
    g = (${f(CAB.wall)} - p.z) / d.z; h = p + d * g; if (g > 0.0 && g < t && h.x > 0.22 && h.y < 1.52) { t = g; c = vec3(0.13, 0.135, 0.14); }
    g = (${f(CAB.z - 0.21)} + 0.14 * ${f(CAB.y)} - p.z - 0.14 * p.y) / (d.z + 0.14 * d.y); h = p + d * g; float x = abs(h.x - ${f(CAB.x)}); if (g > 0.0 && g < t && ((h.y > 0.9 && h.y < 1.60 && x < 0.23 - 0.05 * smoothstep(1.45, 1.6, h.y)) || (h.y > 1.64 && h.y < 1.84 && x < 0.125) || (h.y > 1.55 && h.y < 1.7 && abs(x - 0.06) < 0.008))) { t = g; c = vec3(0.045, 0.047, 0.052); }
    g = (${f(CAB.y)} - p.y) / d.y; h = p + d * g; if (g > 0.0 && g < t && abs(h.x - ${f(CAB.x)}) < 0.23 && abs(h.z - ${f(CAB.z)}) < 0.21) { t = g; c = vec3(0.055, 0.057, 0.062); }
    g = (1.08 - p.y) / d.y; h = p + d * g; if (g > 0.0 && g < t && h.z > 2.13) { t = g; c = vec3(0.05, 0.052, 0.056); }
    g = (2.13 - p.z) / d.z; h = p + d * g; if (g > 0.0 && g < t && h.y < 1.08) { t = g; c = vec3(0.04, 0.042, 0.046); }
    g = dot(cab - p, tilt) / dot(d, tilt); h = p + d * g; float r = length(h - cab); if (g > 0.0 && g < t && (abs(r - 0.217) < 0.015 || r < 0.05 || (r < 0.217 && (abs(h.x - cab.x) < 0.016 && h.z < cab.z || abs(h.z - cab.z) < 0.014)))) { t = g; c = vec3(0.022); }
    if (!real) { g = (${f(CAB.z)} - p.z) / d.z; h = p + d * g; vec2 q = vec2(h.x - ${f(CAB.x)}, h.y), face = vec2(q.x, (q.y - 1.77) * 0.82) / 0.105, body = vec2(q.x / 0.22, (q.y - 1.3) / 0.36); if (g > 0.0 && g < t && min(dot(face, face), dot(body, body)) < 1.0) { t = g; c = dot(face, face) < 1.0 ? (q.y > 1.81 || way > 0.0 ? vec3(0.06, 0.04, 0.03) : vec3(0.40, 0.27, 0.20)) : vec3(0.02, 0.028, 0.05); } }
    lit *= 1.0 - 0.72 * smoothstep(-0.2, 1.3, max(p.z, (p + d * t).z));
  }
  return vec4(c * mix(vec3(0.42 * (1.0 - uNight) + 0.02), vec3(0.80, 0.76, 0.66), lit), into + t);
}
vec3 blind(vec4 s) {
  vec2 cell = vec2(mod(vLamp.y, uCells.x), floor(vLamp.y / uCells.x)), uv = s.w > 0.5 ? vec2(s.x * 0.36, s.y) : s.xy, dot2 = uv * uDots, at = (floor(dot2) + 0.5) / uDots; float thick = max(fwidth(dot2.x), fwidth(dot2.y)), fine = 1.0 - smoothstep(0.25, 0.7, thick); uv = mix(uv, at, fine);
  vec2 inside = clamp(uv, vec2(0.004, 0.02), vec2(0.996, 0.98)); float on = texture2D(uBlind, vec2((cell.x + inside.x) / uCells.x, 1.0 - (cell.y + 1.0 - inside.y) / uCells.y)).r; on = mix(on, step(0.42, on), fine); vec2 f = fract(dot2) - 0.5; on *= mix(0.72, 1.0 - smoothstep(0.30, 0.46, length(f)), fine);
  return vec3(1.0, 0.46, 0.05) * on * mix(1.5, 1.15, uNight);
}`;
export const colour = `
float kind = vColor.a; if (vLamp.w < 0.99 && vLamp.w < toss(floor(gl_FragCoord.xy))) discard;
bool glass = is(kind, 0.251) > 0.5, inner = is(kind, 0.314) > 0.5, sign = is(kind, 0.125) > 0.5, body = is(kind, 0.502) > 0.5; vec3 glow = vec3(0.0); gl_FragDepth = gl_FragCoord.z;
diffuseColor.rgb = body ? livery(vAt, uLong) : uLeaf > 0.5 && is(kind, 0.0) > 0.5 ? leafy(vColor.rgb, vAt) : vColor.rgb; ploughed = glass || sign || inner ? 1.0 : 0.45;
float lit = clamp(uNight * 1.6, 0.0, 1.0); vec3 ray = normalize(vAt - vEye);
if ((glass || inner) && abs(vAt.x) < 1.32) { vec4 room = cabin(vAt, ray, max(lit, inner ? 0.35 : 0.12)); float eye = distance(vAt, vEye), deep = -vViewPosition.z * (eye + room.w) / eye; glow = room.rgb * (inner ? 1.0 : 0.62); diffuseColor.rgb = vec3(0.012); gl_FragDepth = clamp((projectionMatrix[2][2] * deep + projectionMatrix[3][2]) / -deep * 0.5 + 0.5, 0.0, 1.0); }
if (sign) { glow = blind(vSign); diffuseColor.rgb = vec3(0.006); }
if (body && abs(vAt.x) < 1.16 && vAt.y < 1.3 && vAt.z < uLong.x - 0.6 && vAt.z > uLong.y + 0.6) diffuseColor.rgb = vec3(0.06, 0.062, 0.066);
if (body) diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(1.1, 0.35, vAt.y) * (0.5 + 0.5 * toss(floor(vAt.zy * vec2(3.0, 9.0))));`;
export const rough = "float roughnessFactor = glass ? 0.05 : sign ? 0.35 : body ? 0.32 : 0.62;";
export const glowing = `
if (kind > 0.95) glow += vec3(1.0, 0.03, 0.02) * (0.3 * uNight + 1.5 * vLamp.x);
else if (is(kind, 0.749) > 0.5) glow += vec3(1.0, 0.95, 0.86) * (0.35 + 2.6 * uNight);
else if (is(kind, 0.376) > 0.5) glow += vec3(1.0, 0.36, 0.02) * 2.2 * step(0.5, fract(uT * 1.35)) * step(0.5, vLamp.z * (vAt.x > 0.0 ? 1.0 : -1.0));
totalEmissiveRadiance += glow;`;
