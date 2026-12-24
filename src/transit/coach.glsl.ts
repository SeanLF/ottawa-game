export const head = `
attribute vec4 _part; attribute vec4 own; attribute vec4 lamp; attribute vec2 self;
vec2 spun(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 moved(vec3 p, float solid) {
  float code = floor(_part.x + 0.5);
  if (code > 0.5 && code < 2.5) { vec3 mid = vec3(_part.w, _part.y, _part.z) * solid, q = p - mid; q.yz = spun(q.yz, own.x); if (code > 1.5) q.zx = spun(q.zx, own.y); return q + mid; }
  if (code > 2.5 && code < 3.5) { float side = p.x < 0.0 ? 1.0 : -1.0, wide = max(0.0, own.z * side); return p + solid * vec3(-0.07 * side * smoothstep(0.0, 0.25, wide), 0.0, _part.y * _part.z * smoothstep(0.1, 1.0, wide)); }
  if (code > 4.5) { p.zx = spun(p.zx, own.w * _part.y); return p; }
  return p;
}`;
export const varyings = "varying vec3 vAt; varying vec3 vEye; varying vec4 vSign; varying vec4 vLamp; varying vec2 vSelf;";
export const paint = `
uniform vec2 uRoom; uniform vec2 uLong; uniform sampler2D uBlind; uniform vec2 uCells; uniform vec2 uDots; uniform float uT; uniform float uTram;
float toss(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float is(float kind, float what) { return step(abs(kind - what), 0.03); }
vec3 coat(float who) { return (0.03 + 0.20 * pow(toss(vec2(who, 1.0)), 2.0)) * mix(vec3(0.62, 0.74, 1.0), vec3(1.0, 0.74, 0.52), toss(vec2(who, 2.0))) + vec3(0.20, 0.0, 0.01) * step(0.9, toss(vec2(who, 4.0))); }
vec3 livery(vec3 p) {
  float q = uLong.x - p.z, edge = max(1.0 - 0.44 * smoothstep(0.7, 3.6, q), 0.56 + 2.7 * pow(smoothstep(uLong.y - 6.2, uLong.y + 0.4, q), 1.5)), w = fwidth(p.y - edge) + 0.004, red = 1.0 - smoothstep(-w, w, p.y - edge), line = smoothstep(-w, w, p.y - edge - 0.07) * (1.0 - smoothstep(-w, w, p.y - edge - 0.115));
  return mix(vec3(0.80, 0.81, 0.80), vec3(0.56, 0.018, 0.014), max(red, line));
}
vec3 cabin(vec3 p, vec3 d, float lit) {
  d += vec3(equal(d, vec3(0.0))) * 1e-4; vec3 lo = vec3(-1.2, 0.4, uRoom.y), hi = vec3(1.2, 2.62, uRoom.x + 0.35); p = clamp(p, lo + 0.01, hi - 0.01);
  vec3 t3 = (mix(lo, hi, step(0.0, d)) - p) / d; float t = min(t3.x, min(t3.y, t3.z)); vec3 e = p + d * t, c;
  if (t == t3.y) { float strip = step(0.5, abs(e.x)) * step(abs(e.x), 0.72); c = d.y > 0.0 ? mix(vec3(0.46), vec3(1.7, 1.62, 1.45), strip * lit) : vec3(0.075, 0.08, 0.09); }
  else if (t == t3.x) { float pane = step(1.1, e.y) * step(e.y, 2.36) * step(0.06, abs(fract(e.z / 1.42) - 0.5) * 1.42 * step(0.0, 1.0)); c = mix(vec3(0.36, 0.37, 0.38), mix(vec3(0.012, 0.016, 0.024), vec3(0.62, 0.68, 0.72), 1.0 - uNight), pane); }
  else c = vec3(0.24, 0.25, 0.26);
  float way = d.z > 0.0 ? 1.0 : -1.0, first = floor(p.z / 0.82) + max(way, 0.0);
  for (float k = 0.0; k < 6.0; k += 1.0) {
    float row = first + way * k, z = row * 0.82, g = (z - p.z) / d.z; if (g < 0.0 || g > t) continue;
    vec3 h = p + d * g; float col = floor(h.x / 0.5), x = h.x - (col + 0.5) * 0.5; bool aisle = abs(h.x) < 0.24; float who = toss(vec2(row + 31.0, col + 7.0) + vSelf.x * 13.0), here = step(who, vSelf.y);
    if (z > uRoom.x - 0.9 && uLong.x < 5.0) { here = h.x > 0.25 && h.x < 1.05 ? 1.0 : 0.0; x = h.x - 0.65; aisle = h.x < 0.2; }
    if (aisle) continue;
    vec2 face = vec2(x, (h.y - 1.70) * 0.82) / 0.105, body = vec2(x / 0.215, (h.y - 1.22) / 0.36);
    if (here > 0.5 && dot(face, face) < 1.0) { c = h.y > 1.74 || way < 0.0 ? mix(vec3(0.035, 0.025, 0.02), vec3(0.22, 0.14, 0.07), toss(vec2(who, 3.0)) * 0.8) : mix(vec3(0.16, 0.09, 0.06), vec3(0.52, 0.36, 0.28), toss(vec2(who, 9.0))); break; }
    if (h.y > 0.75 && h.y < 1.42 && abs(x) < 0.215) { c = way > 0.0 || here < 0.5 ? mix(vec3(0.05, 0.09, 0.17), vec3(0.03, 0.05, 0.10), step(1.30, h.y)) : coat(who); break; }
    if (here > 0.5 && dot(body, body) < 1.0 && h.y < 1.6) { c = coat(who); break; }
  }
  if (uLong.x < 5.0) lit *= 1.0 - 0.72 * smoothstep(-0.2, 1.3, max(p.z, e.z));
  return c * mix(vec3(0.42 * (1.0 - uNight) + 0.02), vec3(0.80, 0.76, 0.66), lit);
}
vec3 blind(vec4 s) {
  vec2 cell = vec2(mod(vLamp.y, uCells.x), floor(vLamp.y / uCells.x)), uv = s.w > 0.5 ? vec2(s.x * 0.36, s.y) : s.xy, dot2 = uv * uDots, at = (floor(dot2) + 0.5) / uDots; float thick = max(fwidth(dot2.x), fwidth(dot2.y)), fine = 1.0 - smoothstep(0.25, 0.7, thick); uv = mix(uv, at, fine);
  vec2 inside = clamp(uv, vec2(0.004, 0.02), vec2(0.996, 0.98)); float on = texture2D(uBlind, vec2((cell.x + inside.x) / uCells.x, 1.0 - (cell.y + 1.0 - inside.y) / uCells.y)).r; on = mix(on, step(0.42, on), fine); vec2 f = fract(dot2) - 0.5; on *= mix(0.72, 1.0 - smoothstep(0.30, 0.46, length(f)), fine);
  return vec3(1.0, 0.46, 0.05) * on * mix(1.5, 1.15, uNight);
}`;
export const colour = `
float kind = vColor.a; if (vLamp.w < 0.99 && vLamp.w < toss(floor(gl_FragCoord.xy))) discard;
bool glass = is(kind, 0.251) > 0.5, inner = is(kind, 0.314) > 0.5, sign = is(kind, 0.125) > 0.5, body = is(kind, 0.502) > 0.5; vec3 glow = vec3(0.0);
diffuseColor.rgb = body ? livery(vAt) : vColor.rgb; ploughed = glass || sign || inner ? 1.0 : 0.45;
float lit = clamp(uNight * 1.6, 0.0, 1.0); vec3 ray = normalize(vAt - vEye);
if ((glass || inner) && abs(vAt.x) < 1.32) { glow = cabin(vAt, ray, max(lit, inner ? 0.35 : 0.12)) * (inner ? 1.0 : 0.62); diffuseColor.rgb = vec3(0.012); }
if (sign) { glow = blind(vSign); diffuseColor.rgb = vec3(0.006); }
if (body) diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(1.1, 0.35, vAt.y) * (0.5 + 0.5 * toss(floor(vAt.zy * vec2(3.0, 9.0))));`;
export const rough = "float roughnessFactor = glass ? 0.05 : sign ? 0.35 : body ? 0.32 : 0.62;";
export const glowing = `
if (kind > 0.95) glow += vec3(1.0, 0.03, 0.02) * (0.3 * uNight + 1.5 * vLamp.x);
else if (is(kind, 0.749) > 0.5) glow += vec3(1.0, 0.95, 0.86) * (0.35 + 2.6 * uNight);
else if (is(kind, 0.376) > 0.5) glow += vec3(1.0, 0.36, 0.02) * 2.2 * step(0.5, fract(uT * 1.35)) * step(0.5, vLamp.z * (vAt.x > 0.0 ? 1.0 : -1.0));
totalEmissiveRadiance += glow;`;
