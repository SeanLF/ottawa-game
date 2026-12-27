/** How one of the undead looks. Everything is painted by where a spot of the body is before it moves, so it needs no picture, no other model and no more drawing: `vSpot` in metres on a body of 1.7 m to the eyes, `vFace` in metres from the middle of the skull, `vFate` what tells one from the next, and whether it is a grown one. */
export const SPOTS = "varying vec3 vSpot; varying vec3 vFace; flat varying vec3 vFate;";
export const PLACED =
  "vSpot = position * (1.7 / uSkull.y); vFace = position - uSkull; vFate = vec3(fract(sin(dot(wear.xyz, vec3(0.0127, 0.0311, 0.0719))) * 4375.85), fract(sin(dot(wear.xyz, vec3(0.0269, 0.0183, 0.0243))) * 2751.32), step(1.5, uSkull.y));";
export const DEAD = `
${SPOTS} float shines = 0.0;
const vec3 TONES = vec3(0.3, 0.59, 0.11);
float lotAt(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float mottle(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 o = vec2(0.0, 1.0);
  return mix(mix(mix(lotAt(i), lotAt(i + o.yxx), f.x), mix(lotAt(i + o.xyx), lotAt(i + o.yyx), f.x), f.y), mix(mix(lotAt(i + o.xxy), lotAt(i + o.yxy), f.x), mix(lotAt(i + o.xyy), lotAt(i + o.yyy), f.x), f.y), f.z);
}
/** \`had\` is the colour there, \`cheek\` the skin of that person, \`about\` how light the picture is round this spot. */
vec3 deadAt(vec3 had, vec3 cheek, float about) {
  float own = dot(cheek, TONES), light = dot(had, TONES), px = max(fwidth(vFace.y), 0.0004), front = step(0.0, vFace.z), side = vFate.x < 0.5 ? 1.0 : -1.0, grown = vFate.z;
  vec3 at = vSpot + vFate.xyx * 3.0; float fine = mottle(at * 42.0), wide = mottle(at * 13.0), rag = mottle(at * vec3(46.0, 17.0, 46.0)) - 0.5;
  bool body = vGarb < 0.1, head = body && vMapUv.x > 0.6667, hair = vGarb > 0.1 && vGarb < 0.5, cloth = vGarb > 0.5 && vGarb < 5.5 || vGarb > 9.5;
  vec3 mine = had / (had.r + had.g + had.b + 0.002), his = cheek / (cheek.r + cheek.g + cheek.b + 0.002); float share = light / max(own, 0.01);
  float skin = !body ? 0.0 : head || abs(vSpot.x) > 0.575 ? 1.0 : (1.0 - smoothstep(0.05, 0.11, distance(mine, his))) * smoothstep(0.22, 0.42, share) * (1.0 - smoothstep(1.9, 2.6, share));
  float fold = clamp(light / max(about, 0.01), 0.55, 1.35);
  vec3 grey = mix(vec3(0.135, 0.165, 0.120), vec3(0.330, 0.400, 0.285), smoothstep(0.04, 0.32, own));
  grey = mix(grey, grey * vec3(0.50, 0.34, 0.46), 0.85 * smoothstep(0.56, 0.74, wide)); grey = mix(grey, grey * vec3(1.35, 1.25, 0.80), 0.55 * smoothstep(0.58, 0.8, fine)); grey *= 0.82 + 0.36 * fine;
  vec3 c = mix(had, vec3(light) * vec3(1.06, 1.0, 0.86), 0.42) * 0.70;
  if (hair) c = mix(had, vec3(light) * vec3(0.95, 0.96, 0.85), 0.65) * 0.65 + 0.030 * smoothstep(0.5, 0.8, fine);
  float dirt = max(0.75 * smoothstep(0.45, 0.78, mottle(at * 8.0)), 0.80 * smoothstep(0.75, 0.05, vSpot.y + 0.25 * (wide - 0.5)));
  if (!hair) c = mix(c, vec3(0.042, 0.034, 0.024) * (0.7 + 0.6 * fine), dirt * (skin > 0.5 ? 0.25 : 0.80));
  float rip = 0.0, edge = 9.0, hanging = step(3.5, vGarb) * step(vGarb, 5.5);
  if (grown > 0.5 && (body && !head || cloth && hanging < 0.5)) {
    float leg = vSpot.y - (0.42 + 0.30 * vFate.y) - 0.16 * rag, legs = vGarb < 0.5 || vGarb > 9.5 ? 1.0 : 0.0; if (legs > 0.5 && vSpot.x * side > 0.0 && abs(vSpot.x) < 0.34 && vSpot.y > 0.115) edge = min(edge, leg);
    bool thin = body || uCut > 8.5; float arm = 0.41 + 0.10 * vFate.y + 0.07 * rag - vSpot.x * -side; if (thin && vGarb < 2.6 && vSpot.y > 0.85) edge = min(edge, arm);
    if (abs(vSpot.x) < 0.26 && vSpot.y > 0.82) {
      bool behind = vFace.z < -0.045; vec2 p = behind ? vec2(vSpot.x - side * 0.03, vSpot.y - 1.27) : vec2(vSpot.x + side * 0.07, vSpot.y - 1.09); p = vec2(p.x * 0.88 + p.y * 0.48 * side, p.y * 0.88 - p.x * 0.48 * side);
      edge = min(edge, (length(p / (behind ? vec2(0.175, 0.062) : vec2(0.115, 0.045))) - 1.0) * 0.06 + 0.05 * rag);
      if (behind) edge = min(edge, (length((p - vec2(0.02, -0.16)) / vec2(0.12, 0.030)) - 1.0) * 0.05 + 0.04 * rag);
    }
    rip = 1.0 - smoothstep(-px, px, edge);
  }
  vec3 bare = grey * (0.75 + 0.25 * smoothstep(0.0, -0.035, edge));
  c = mix(c, grey * fold, skin); c = mix(c, bare, rip * (1.0 - skin)); c *= 1.0 - 0.75 * (1.0 - skin) * (1.0 - smoothstep(0.002, 0.010 + px, abs(edge)));
  if (head) {
    vec2 eye = vec2(abs(vFace.x) - mix(0.0245, 0.0310, grown), vFace.y + 0.040); float ring = length(eye * vec2(0.82, 1.0)), hollow = length((vec2(abs(vFace.x), vFace.y) - vec2(0.041, -0.088)) * vec2(1.3, 0.8));
    c *= 1.0 - front * 0.55 * (1.0 - smoothstep(0.008, 0.026, hollow)); c = mix(c, vec3(0.013, 0.007, 0.010), front * 0.95 * (1.0 - smoothstep(0.013, 0.031 + px, ring)));
    float wideness = max(0.0085, 0.95 * px); shines = front * (1.0 - smoothstep(wideness - px * 0.5, wideness + px * 0.5, ring)); c = mix(c, mix(vec3(0.70, 0.70, 0.52), vec3(0.02), (1.0 - smoothstep(0.0022, 0.0034, ring))), shines);
    float mouth = length(vec2(vFace.x * 0.75, vFace.y + mix(0.092, 0.107, grown))); c = mix(c, vec3(0.020, 0.008, 0.009), front * 0.75 * (1.0 - smoothstep(0.008, 0.019, mouth)));
  }
  if (grown > 0.5) {
    float runs = smoothstep(0.48, 0.62, mottle(vec3(vFace.x * 95.0, vFace.y * 7.0, vFate.x * 9.0))), wet = 0.0;
    if (vFace.z > 0.0) { wet = 1.0 - smoothstep(0.020, 0.044, length(vec2(vFace.x * 0.72, vFace.y + 0.114)) + 0.030 * rag); wet = max(wet, runs * step(abs(vFace.x), 0.042) * step(vFace.y, -0.105) * step(-0.30, vFace.y)); }
    if (vFace.z > -0.03 && !head) wet = max(wet, 1.0 - smoothstep(0.075, 0.150, length(vec2(vSpot.x - 0.02 * side, (vSpot.y - 1.37) * (vSpot.y < 1.37 ? 0.60 : 1.1))) + 0.10 * rag));
    wet = max(wet, 0.92 * smoothstep(0.50, 0.57, abs(vSpot.x) + 0.10 * rag)); wet = max(wet, 0.85 * smoothstep(0.66, 0.74, mottle(at * 11.0 + 5.0)) * step(0.5, vSpot.y) * step(vSpot.y, 1.3)); wet = max(wet, 0.8 * (1.0 - smoothstep(0.004, 0.024, abs(edge + 0.010))));
    if (hair) wet *= 0.4;
    c = mix(c, mix(vec3(0.085, 0.0050, 0.0045), vec3(0.150, 0.0085, 0.0070), fine), wet);
  }
  return mix(had, c, vIll);
}`;
/** The hem of a long skirt hangs in rags. */
const RAGS =
  "if (vIll > 0.6 && vGarb > 3.5 && vGarb < 4.5 && uCut > 13.5 && vSpot.y < 0.05 + 0.17 * mottle(vec3(vSpot.x * 26.0, vFate.x * 7.0, vSpot.z * 26.0))) discard;";
export const DIES = `if (vIll > 0.0 && (uCut < 7.5 || uCut > 8.5)) { diffuseColor.rgb = deadAt(diffuseColor.rgb, textureLod(map, vec2(0.835, 0.235), 5.0).rgb, dot(textureLod(map, vMapUv, 4.0).rgb, TONES)); ${RAGS} }`;
/** The eyes give back the light of the night. */
export const SHINES =
  "if (vIll > 0.5) totalEmissiveRadiance += vec3(0.95, 0.88, 0.46) * shines * (0.10 + 1.5 * uNight);";
