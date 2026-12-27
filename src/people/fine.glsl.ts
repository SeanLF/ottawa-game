import rules from "./fine.json" with { type: "json" };

/** The table of how the corners go: so wide, and two cells for each movement of a corner, its way and what that does to the way it looks. */
export const WIDE = 1024,
  MOVES = Object.keys(rules.moves),
  EACH = MOVES.length * 2;
const at = (name: string): number => MOVES.indexOf(name);
/**
 * Moves a corner of the fine face before the bones do. `mood` is how far the lids are closed, the corners of the mouth up or down, the jaw open and the lips round; `mien` the brows up or down, and where the eyes look: to his left and up, in radians.
 * `moods` says where these come from: a row for each body, or one for all of it.
 */
export const moved = (moods: "attribute" | "uniform"): string => `
#ifdef FINE
attribute vec2 kind; ${moods} vec4 mood; ${moods} vec4 mien; uniform highp sampler2D uGoes; uniform int uFrom; uniform vec4 uBalls[2]; uniform vec4 uBrow;
flat varying float vKind; varying float vShade; varying vec3 vBall; flat varying vec2 vEyes; varying vec3 vAxis; varying vec3 vAside;
void goes(inout vec3 p, inout vec3 n) {
  vKind = kind.x; vShade = kind.x < 0.5 ? 1.0 : kind.y / 255.0; vBall = vec3(0.0, 0.0, 1.0); vEyes = mien.yz; vAxis = vAside = vec3(0.0);
  if (kind.x < 0.5) return;
  if (kind.x > 1.5) { vec4 ball = uBalls[int(kind.x + 0.5) - 2]; vBall = (p - ball.xyz) / ball.w; return; }
  float much[${MOVES.length}]; much[${at("blink")}] = mood.x; much[${at("smile")}] = max(mood.y, 0.0); much[${at("frown")}] = max(-mood.y, 0.0); much[${at("jaw")}] = mood.z; much[${at("round")}] = mood.w; much[${at("raise")}] = max(mien.x, 0.0); much[${at("lower")}] = max(-mien.x, 0.0);
  int own = (gl_VertexID - uFrom) * ${EACH};
  for (int m = 0; m < ${MOVES.length}; m++) { if (abs(much[m]) < 0.003) continue; int o = own + m * 2; p += texelFetch(uGoes, ivec2(o % ${WIDE}, o / ${WIDE}), 0).xyz * much[m]; o += 1; n += texelFetch(uGoes, ivec2(o % ${WIDE}, o / ${WIDE}), 0).xyz * much[m]; }
  for (int e = 0; e < 2; e++) { vec3 d = p - uBalls[e].xyz; float l = length(d); if (l < uBalls[e].w * 1.02) p = uBalls[e].xyz + d * (uBalls[e].w * 1.02 / l); }
  n = normalize(n);
}
/** Under a hat hair and brow are pressed in, as people/coats.mjs does with the old skin. */
vec3 pressed(vec3 p, vec3 mid) {
  vec3 q = (p - mid) / uBrow.xyz; float z = clamp(q.z, -1.0, 1.0), low = uBrow.w < 0.5 ? 0.02 - 0.92 * (0.5 - z * 0.5) : uBrow.w < 1.5 ? 0.06 : uBrow.w > 2.5 ? 0.2 - 0.62 * (0.5 - z * 0.5) : z > 0.0 ? 1.3 * pow(z, 1.4) - 0.6 : 0.3 * z - 0.6, out1 = length(q / vec3(1.06, 1.19, 1.04));
  return q.y > low - 0.18 && out1 > 0.97 ? mid + (p - mid) * (0.97 / out1) : p;
}
#else
void goes(inout vec3 p, inout vec3 n) {}
#endif`;
/** Where the eyes look, in the picture: \`pose\` is what the bones do. */
export const EYED = `
#ifdef FINE
if (kind.x > 1.5) {
  mat3 turn = mat3(modelViewMatrix) *
  #ifdef USE_INSTANCING
    mat3(instanceMatrix) *
  #endif
    mat3(pose); vAxis = turn * vec3(sin(mien.y) * cos(mien.z), sin(mien.z), cos(mien.y) * cos(mien.z)); vAside = turn * vec3(cos(mien.y), 0.0, -sin(mien.y));
}
#endif`;
