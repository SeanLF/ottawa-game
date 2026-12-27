import { LEAFED, PALE } from "../../people/clothes";
import { DYES, LEAST, LOW, ROOM, SPARSEST, STEP, WAYS } from "./look.ts";

const f = (v: number): string => v.toFixed(4),
  rgb = (hex: number): string => `vec3(${[16, 8, 0].map((s) => f((((hex >> s) & 255) / 255) ** 2.2)).join(", ")})`;
/** Where somebody of the crowd stands just now, and whether another drawing has him: within `uHim.z` metres the finer figure, within `uHim.w` one of our people. In all three he makes room for the visitor and for the lens behind him, as `aside` in look.ts does. */
export const PLACE = `attribute vec4 who; uniform vec2 uFrom; uniform vec4 uHim;
vec2 asideOf(vec2 p, vec2 from) { vec2 d = p - from; float far = length(d); return far >= ${f(ROOM)} || far < 0.0001 ? p : from + d * (${f(LEAST)} + far * ${f(1 - LEAST / ROOM)}) / far; }
vec2 placeOf(out float ground, out bool real) {
  vec2 p = uFrom + who.xy * ${f(STEP)}; ground = ${f(LOW)} + who.z * 0.01; float far1 = distance(p, uHim.xy);
  #ifdef CLOSE
    real = far1 >= uHim.z || far1 < uHim.w;
  #elif defined(SHADE)
    real = far1 < uHim.w;
  #else
    real = far1 < uHim.z;
  #endif
  p = asideOf(p, uHim.xy);
  return abs(cameraPosition.y - ground - 1.6) < 1.6 ? asideOf(p, vec2(cameraPosition.x, -cameraPosition.z)) : p;
}`;
/** Everybody stands, and now and then waves the flag, claps or throws both arms up; together with those round him, and more of them while there is something to see. */
export const HEAD = `attribute vec3 one; attribute vec3 two; attribute vec3 claps; attribute vec3 both; attribute vec3 films; attribute vec4 bent; attribute vec2 spot; attribute vec2 rest; attribute vec4 dye;
uniform vec3 uShow; uniform float uCheer; uniform float uWhole;
varying vec2 vSpot; varying vec2 vRest; varying vec3 vDye; flat varying vec4 vSay;
${PLACE}
float tossed(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;
export const BODY = `
float ground, look1 = floor(who.w / ${f(WAYS)}), own = tossed(who.xy * 0.013), flagged = mod(floor(look1 / 32.0), 2.0), worn1 = floor(look1 / 128.0), caped = step(3.5, worn1), hat1 = worn1 - 4.0 * caped, part = bent.w;
bool real; vec2 stands = placeOf(ground, real);
float slot = uT / 6.0 + own * 9.0, luck = tossed(vec2(own, floor(slot))), over = smoothstep(0.0, 0.08, fract(slot)) * (1.0 - smoothstep(0.90, 1.0, fract(slot)));
float lively = uCheer * (0.75 + 0.5 * sin(stands.x * 0.11 + uT * 0.31) * sin(stands.y * 0.13 - uT * 0.23)), beat = uT * (5.6 + own) + own * 40.0, hop = 0.0;
if (flagged > 0.5 && luck < lively * 0.62) transformed = mix(transformed, mix(one, two, 0.5 + 0.5 * sin(beat)) * 0.001, over);
else if (luck < lively * 0.74) transformed = mix(transformed, mix(transformed, claps * 0.001, 0.86 + 0.14 * sin(beat * 2.6)), over);
else if (uShow.z > 0.0 && luck > 0.86) transformed = mix(transformed, films * 0.001, over);
else if (luck < lively) { transformed = mix(transformed, both * 0.001, over); hop = over * 0.09 * abs(sin(beat * 0.9)) * uCheer; }
if (part > 4.5) transformed.z -= 0.06 * (1.0 - rest.y) * (0.5 + 0.5 * sin(uT * (1.3 + own) + rest.x * 4.0 + own * 40.0));
else if (part > 1.5 && part < 2.5) { transformed.z += 0.05 * rest.x * sin(9.0 * rest.x - uT * 9.0 + own * 40.0); transformed.y -= 0.03 * rest.x; }
bool sees = uShow.z > own * 4.0;
float way1 = mod(who.w, ${f(WAYS)}) * ${f((Math.PI * 2) / WAYS)};
if (sees) { transformed.z -= dye.a * 0.5 * 0.55; way1 = atan(uShow.y - stands.y, uShow.x - stands.x) + (own - 0.5) * 0.7; }
transformed.x += 0.018 * position.y * sin(uT * (0.7 + own * 0.5) + own * 60.0);
way1 += 1.5708 + 0.12 * sin(uT * 0.23 + own * 80.0);
bool bare1 = part > 0.5 && (part < 2.5 ? flagged < 0.5 : part > 4.5 ? caped < 0.5 : part > 3.5 ? hat1 < 2.5 : hat1 < 0.5);
#ifdef FINE
  if (part > 2.5 && part < 3.5 && hat1 > 2.5) bare1 = true;
#else
  if (part > 2.5 && part < 3.5 && hat1 > 2.5) transformed.y += 0.24 * rest.x;
  float away1 = distance(cameraPosition, vec3(stands.x, ground, -stands.y)); transformed.xz *= (1.0 + 0.35 * smoothstep(40.0, 110.0, away1)) * pow(clamp(uWhole / max(away1, 1.0), ${f(SPARSEST)}, 1.0), -0.75);
#endif
float c1 = cos(way1), s1 = sin(way1), size1 = 0.93 + 0.11 * own;
transformed = vec3(stands.x + (transformed.x * c1 + transformed.z * s1) * size1, ground + transformed.y * size1 + hop, -stands.y + (transformed.z * c1 - transformed.x * s1) * size1);
vNormal = normalize(normalMatrix * vec3(bent.x * c1 + bent.z * s1, bent.y, bent.z * c1 - bent.x * s1));
if (real || bare1) transformed = vec3(0.0, -9999.0, 0.0);
vSpot = spot; vRest = rest; vDye = pow(dye.rgb, vec3(2.2)); vSay = vec4(part > 2.5 ? hat1 : mod(look1, 16.0), mod(floor(look1 / 16.0), 2.0), mod(floor(look1 / 64.0), 2.0), part);`;
export const PAINT = `uniform sampler2D uSheet;
${PALE} varying vec2 vSpot; varying vec2 vRest; varying vec3 vDye; flat varying vec4 vSay;
const vec3 DYES[${DYES.length}] = vec3[${DYES.length}](${DYES.map(rgb).join(", ")});
${LEAFED}`;
/** The shirts are cut as in SWIM of src/people/clothes.ts, so that somebody looks the same when he comes close and is drawn as one of our people. */
export const COLOUR = `
const vec3 RED1 = vec3(0.56, 0.008, 0.014), WHITE1 = vec3(0.84, 0.83, 0.80);
if (vSay.w > 4.5) diffuseColor.rgb = abs(vRest.x - 0.5) > 0.36 || leafAt(vec2((vRest.x - 0.5) * 27.0, 11.5 - (vRest.y - 0.5) * 37.0)) ? RED1 : WHITE1;
else if (vSay.w > 3.5) diffuseColor.rgb = vRest.y > 0.0 && fract(vRest.y * 2.5) > 0.5 ? WHITE1 : RED1;
else if (vSay.w > 2.5) {
  bool white1 = vSay.x > 1.5 && vSay.x < 2.5;
  #ifdef FINE
    if (leafAt(vec2(vRest.x * 330.0, 11.5 - (vRest.y - 0.052) * 330.0))) white1 = !white1;
  #endif
  diffuseColor.rgb = white1 ? WHITE1 : vec3(0.50, 0.010, 0.016);
}
else if (vSay.w > 1.5) { bool red1 = abs(vRest.x - 0.5) > 0.25 || leafAt(vec2((vRest.x - 0.5) * 47.5, 11.5 - (vRest.y - 0.5) * 23.7)); diffuseColor.rgb = red1 ? RED1 : WHITE1; }
else if (vSay.w > 0.5) diffuseColor.rgb = vec3(0.36, 0.21, 0.10);
else {
  float x = abs(vRest.x), y = vRest.y, fold = 1.0; bool head1 = y > 1.5;
  #ifdef FINE
    vec3 seen = texture2D(uSheet, vSpot).rgb;
    #ifdef CLOSE
      vec2 mine = vSpot; seen = paler(seen);
    #else
      vec2 mine = fract(vSpot * vec2(2.0, 4.0));
    #endif
    head1 = mine.x > 0.6667; diffuseColor.rgb = seen;
    fold = clamp(dot(seen, vec3(0.33)) / max(dot(textureLod(uSheet, vSpot, 4.0).rgb, vec3(0.33)), 0.01), 0.72, 1.2);
  #else
    diffuseColor.rgb = vDye;
  #endif
  if (!head1) {
    float soft1 = fwidth(y) + 0.003, sleeve = (x - 0.21) * 0.72 - (y - 1.43) * 0.69, on1 = smoothstep(0.90 - soft1, 0.90 + soft1, y) * (x < 0.26 ? 1.0 : 1.0 - smoothstep(0.23 - soft1, 0.23 + soft1, sleeve)) * (1.0 - (1.0 - smoothstep(0.080, 0.088, x)) * smoothstep(1.455 - soft1, 1.455 + soft1, y + 0.35 * x));
    vec3 shirt = DYES[int(vSay.x + 0.5)];
    #ifdef FINE
      if (vSay.y > 0.5 && x < 0.13 && leafAt(vec2(x * 78.0, 11.5 - (y - 1.24) * 78.0))) shirt = shirt.g > 0.4 ? vec3(0.50, 0.010, 0.016) : vec3(0.80, 0.79, 0.76);
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, shirt * (0.55 + 0.45 * fold), on1);
  }
  #ifdef FINE
    else if (vSay.z > 0.5) { vec2 cheek1 = (mine - vec2(0.66667, 0.0)) * vec2(3.0, 2.0); if (cheek1.y < 0.6 && leafAt(vec2((abs(cheek1.x - 0.5) - 0.095) * 330.0, 11.5 + (cheek1.y - 0.40) * 300.0))) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.012, 0.018), 0.85); }
  #endif
}`;
