import { windows } from "./rule.ts";

/** Broken windows for whatever draws glass. Set `atP`, the place in the scene, and `alongP`, the way along the wall, before you ask. With no broken window near him it costs one comparison. `shatter` gives how far the glass is gone (0 or 1), how bright a crack or an edge is, and by how much this piece is tilted. */
export const shatters = `
uniform float uBroken; uniform vec4 uHoles[${windows.most * 3}]; vec3 atP = vec3(0.0), alongP = vec3(1.0, 0.0, 0.0);
float tossP(float n) { return fract(sin(n * 12.9898) * 437.5453); }
vec3 crackedP(vec2 p, vec2 half1, vec4 how, float salt) {
  vec2 r = p - how.xy; float far = length(r), px = fwidth(p.x) + fwidth(p.y) + 0.0008, open = step(1.5, how.z), n = mix(13.0, 27.0, open), turn = atan(r.y, r.x) / 6.2831853 + 0.5;
  float t = turn * n + 0.9 * sin(turn * 25.13274 + salt * 40.0) + 0.35 * sin(turn * 56.54867 + salt * 90.0), i = mod(floor(t + 0.5), n), sector = mod(floor(t), n), f = fract(t), beside = abs(t - floor(t + 0.5)) / n * 6.2831853 * far;
  float edge = min(half1.x - abs(p.x), half1.y - abs(p.y)), tilt = tossP(sector + salt * 17.0) - 0.5;
  if (open > 0.5) {
    float long1 = tossP(sector + salt * 31.0), tooth = 0.03 + (0.05 + 0.5 * long1 * long1 * long1) * (1.0 - abs(2.0 * f - 1.0)) * min(1.0, half1.y);
    return edge > tooth ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.9 * (1.0 - smoothstep(0.004, 0.012 + px, tooth - edge)), tilt);
  }
  float reach = 0.25 + 1.5 * tossP(i + salt * 53.0), spoke = (1.0 - smoothstep(0.0012, 0.0025 + px, beside)) * (1.0 - smoothstep(reach * 0.7, reach, far));
  float ring = log2(far / 0.05 + 0.001) * 1.25 + 0.5 * tossP(sector + salt * 7.0), web = step(0.45, tossP(sector * 3.1 + floor(ring) * 11.0 + salt)) * (1.0 - smoothstep(0.0012, 0.0025 + px, abs(fract(ring) - 0.5) * far * 0.55)) * (1.0 - smoothstep(0.35, 0.75, far));
  float hole = 1.0 - smoothstep(0.012, 0.02 + px, far), crush = 1.0 - smoothstep(0.02, 0.075, far);
  return vec3(hole, max(max(spoke, web) * 0.8, crush * 0.7) * (1.0 - hole), tilt * (1.0 - smoothstep(0.3, 0.9, far)));
}
vec3 shatter(vec2 off) {
  vec3 out1 = vec3(0.0);
  for (int k = 0; k < ${windows.most}; k++) {
    if (float(k) >= uBroken) break;
    vec4 a = uHoles[k * 3], b = uHoles[k * 3 + 1]; vec3 d = atP - a.xyz;
    if (dot(d, d) > 60.0 || abs(dot(alongP.xz, b.zw)) < 0.9 || abs(d.x * b.w - d.z * b.z) > 0.6) continue;
    vec2 p = vec2(dot(d.xz, b.zw), d.y) + off;
    if (abs(p.x) < b.x && abs(p.y) < b.y) out1 = crackedP(p, b.xy, uHoles[k * 3 + 2], a.w);
  }
  return out1;
}
`;
