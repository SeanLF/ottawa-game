import * as THREE from "three";
import { patch } from "../core";
import { facade } from "../facade.glsl.js";
import type { Files } from "./files";

export const uCells: { value: THREE.Texture | null } = { value: null }, uThin = { value: 0 };
const maps = `
uniform sampler2D high0; uniform sampler2D high1; uniform sampler2D high2; uniform sampler2D cells;
const vec3 HALF3 = vec3(4096.0, 12288.0, 32768.0); const vec3 PHOTO3 = vec3(3072.0, 12288.0, 32768.0);
float reachOf(vec2 p) { vec2 a = abs(p); return max(a.x, a.y); }
vec2 uvOf(vec2 p, float half1) { return p / (2.0 * half1) + 0.5; }
float highAt(vec2 p) {
  float r = reachOf(p), a = smoothstep(3600.0, 4000.0, r), b = smoothstep(11000.0, 12000.0, r);
  float h = a < 1.0 ? textureLod(high0, uvOf(p, HALF3.x), 0.0).r : 0.0;
  if (a > 0.0) { float m = b < 1.0 ? textureLod(high1, uvOf(p, HALF3.y), 0.0).r : 0.0; if (b > 0.0) m = mix(m, textureLod(high2, uvOf(p, HALF3.z), 0.0).r, b); h = mix(h, m, a); }
  return h;
}`;
const share = "if (vShare > 0.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < vShare) discard;";
const photo = `
uniform sampler2D photo0; uniform sampler2D photo1; uniform sampler2D photo2;
vec4 photoAt(vec2 p) {
  float r = reachOf(p), a = smoothstep(2760.0, 3000.0, r), b = smoothstep(11000.0, 12000.0, r);
  return mix(mix(texture2D(photo0, uvOf(p, PHOTO3.x)), texture2D(photo1, uvOf(p, PHOTO3.y)), a), texture2D(photo2, uvOf(p, PHOTO3.z)), b);
}`;
const closer = `#include <project_vertex>
if (vHold > 0.5) { float nearer = mvPosition.z * 0.994 + 2.0; gl_Position.z = (projectionMatrix[2][2] * nearer + projectionMatrix[3][2]) / -nearer * gl_Position.w; }`;
const finish = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  const first = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    s.vertexShader = s.vertexShader.replace("#include <project_vertex>", closer).replace("#include <fog_vertex>", "vFogDepth = length(mvPosition.xyz);");
  };
  return m;
};
export const looks = ({ heights, photos }: Files) => {
  const uniforms = { uThin, cells: uCells, ...Object.fromEntries(heights.map((c, k) => [`high${k}`, { value: c.map }])), ...Object.fromEntries(photos.map((c, k) => [`photo${k}`, { value: c.map }])) };
  const ground = finish(patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), "farGround", `${maps}
attribute vec3 node; flat varying float vShare; varying vec2 vAt; float vHold;`, `
vec2 at1 = node.xy + position.xy * node.z, cell1 = floor((node.xy + 0.5) / 128.0) + 64.0; vec4 owner = node.z < 129.0 && min(cell1.x, cell1.y) >= 0.0 && max(cell1.x, cell1.y) < 128.0 ? texelFetch(cells, ivec2(cell1), 0) : vec4(0.0);
vShare = owner.r; vHold = owner.g; vAt = at1; transformed = vec3(at1.x, highAt(at1) - position.z * (node.z * 0.05 + 3.0), -at1.y);`, `${maps}${photo}
flat varying float vShare; varying vec2 vAt; float wet1 = 0.0;`, {
    color_fragment: `${share}
vec4 shot = photoAt(vAt); vec3 real = shot.rgb; float dr = dreamAt(vAt); wet1 = smoothstep(0.35, 0.65, 1.0 - shot.a);
float green = smoothstep(0.02, 0.14, (real.g - max(real.r, real.b)) / (real.g + 0.004)), grey = dot(real, vec3(0.35, 0.45, 0.2)); vec3 town = pow(mix(real, grey * vec3(1.03, 1.0, 0.95), 0.75), vec3(0.86)) * 0.80 * vec3(1.07, 1.0, 0.87), wood = pow(real, vec3(0.72)) * 0.78; wood = max(mix(vec3(dot(wood, vec3(0.3, 0.6, 0.1))), wood, 1.7) * vec3(0.80, 1.0, 0.52), 0.0); real = mix(town, wood, green);
float leafy = max(green, dr * 0.7); vec3 lawn = mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), fbm(vAt * 0.02)); vec3 land = mix(real, lawn * (0.6 + 1.2 * grey), dr * 0.6);
land *= mix(vec3(1.0), mix(vec3(1.18, 0.98, 0.62), vec3(0.88, 1.10, 0.80), step(uSeason.y, uSeason.z)), leafy * 0.75 * max(uSeason.y, uSeason.z));
vec2 wv = vAt * 0.012 + uT * vec2(0.012, 0.009); float ripple = noise2(wv) + 0.5 * noise2(wv * 2.7), ice = smoothstep(0.35, 0.75, uSeason.x); vec3 deep = mix(mix(vec3(0.045, 0.075, 0.062), vec3(0.075, 0.115, 0.092), ripple), mix(vec3(0.03, 0.085, 0.085), vec3(0.05, 0.13, 0.12), ripple), dr); deep = mix(deep, mix(vec3(0.36, 0.45, 0.50), vec3(0.56, 0.63, 0.68), fbm(vAt * 0.03)), ice);
ploughed = wet1 * (1.0 - ice * smoothstep(0.42, 0.6, fbm(vAt * 0.012)) * 0.9); diffuseColor.rgb = mix(land, deep, wet1);`,
    roughnessmap_fragment: "roughnessFactor = mix(0.95, mix(0.12, 0.35, ice), wet1);",
    normal_fragment_begin: `float e1 = reachOf(vAt) < 3900.0 ? 16.0 : reachOf(vAt) < 11900.0 ? 64.0 : 128.0; vec3 slope = vec3(highAt(vAt - vec2(e1, 0.0)) - highAt(vAt + vec2(e1, 0.0)), 2.0 * e1, highAt(vAt + vec2(0.0, e1)) - highAt(vAt - vec2(0.0, e1))); normal = normalize((viewMatrix * vec4(normalize(mix(slope, vec3(0.0, 1.0, 0.0), wet1)), 0.0)).xyz);`,
  }, uniforms) as THREE.MeshStandardMaterial);
  const house = finish(patch(new THREE.MeshStandardMaterial({ roughness: 0.9 }), "farHouse", `
uniform sampler2D cells; uniform float uThin; attribute vec4 spot; attribute vec4 tall; attribute vec4 turn; flat varying float vShare; flat varying vec4 vWho; flat varying float vDream; varying vec3 vWall; varying vec2 vAt; float vHold;`, `
vec2 cell1 = vec2(mod(turn.w, 256.0), floor(turn.w / 256.0)); vec4 owner = cell1.x < 127.5 && cell1.y < 127.5 ? texelFetch(cells, ivec2(cell1), 0) : vec4(0.0); vShare = owner.r; vHold = owner.g;
float c1 = cos(turn.x), s1 = sin(turn.x), side1 = abs(normal.x); vec2 eye1 = uMe.xy - spot.xy; float facing = normal.y > 0.5 ? 1.0 : side1 > 0.5 ? (c1 * eye1.x + s1 * eye1.y < 0.0 ? -1.0 : 1.0) : (s1 * eye1.x - c1 * eye1.y < 0.0 ? -1.0 : 1.0); vec2 local = position.xz * facing * vec2(1.0, -1.0) * spot.zw, at1 = spot.xy + vec2(c1 * local.x - s1 * local.y, s1 * local.x + c1 * local.y);
vDream = dreamAt(spot.xy); vec3 flats = mix(tall.yzw, vec3(low(tall.y), low(tall.z), low(tall.w)), vDream); float shown1 = clamp((max(max(spot.z, spot.w) * 0.35, tall.z - tall.y) / (length(eye1) * uThin + 0.01) - 1.0) * 5.0, 0.0, 1.0), up1 = position.y > 0.5 ? mix(flats.x, flats.y, shown1) : tall.y < 0.1 ? -4.0 : flats.x, long1 = mix(spot.z, spot.w, side1);
vWho = vec4(long1, flats.z, turn.y, turn.z); vWall = vec3((mix(position.x * normal.z, -position.z * normal.x, side1) + 0.5) * long1, up1, normal.y); vAt = at1;
transformed = vShare > 0.995 || shown1 <= 0.0 ? vec3(0.0, -900.0, 0.0) : vec3(at1.x, tall.x + up1, -at1.y); vNormal = normalize(normalMatrix * vec3(facing * (c1 * normal.x + s1 * normal.z), normal.y, facing * (c1 * normal.z - s1 * normal.x)));`, `${maps}${photo}
flat varying float vShare; flat varying vec4 vWho; flat varying float vDream; varying vec3 vWall; varying vec2 vAt; const vec2 vFoot = vec2(0.0); const vec4 vPaint = vec4(0.0); ${facade}`, {
    color_fragment: `${share}
Skin skin; vec2 q1 = vWall.xy; float wide2 = max(fwidth(q1.x), fwidth(q1.y));
if (vWall.z > 0.5) {
  vec3 tar = mix(vec3(0.24, 0.235, 0.23) * (0.8 + 0.35 * noise2(vAt * 0.5)), pow(photoAt(vAt).rgb, vec3(0.85)) * 0.72, 1.0 - smoothstep(22.0, 40.0, vWall.y)), meadow = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), fbm(vAt * 0.7 + vWho.z) * 0.7 + noise2(vAt * 6.0) * 0.4);
  skin = Skin(mix(tar, meadow, smoothstep(0.2, 0.7, vDream)), 0.95, vec3(0.0));
} else {
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, outV = normalize(vNormal), alongV = cross(upV, outV), eyeV = -normalize(vViewPosition), ray1 = vec3(dot(eyeV, alongV), dot(eyeV, upV), dot(eyeV, outV));
  if (vDream < 0.5) skin = today(q1, vWho.x, vWho.y, vWho.z, vWho.w, ray1); else skin = timber(q1, vWho.x, vWho.y, vWho.z, 0.0);
  float blur1 = smoothstep(0.35, 1.3, wide2) * uNight; if (blur1 > 0.0 && q1.y < vWho.y - 1.0) { float l1 = max(0.0, log2(wide2 / 1.1)), l0 = floor(l1); vec2 w0 = vec2(3.2, 3.4) * exp2(l0); float lit = mix(step(0.66, hash2(floor(q1 / w0) + vWho.z)), step(0.66, hash2(floor(q1 / w0 / 2.0) + vWho.z)), l1 - l0); skin.glow += blur1 * lit * mix(vec3(1.0, 0.66, 0.34), vec3(0.95, 0.88, 0.75), hash1(vWho.z)) * 0.2; }
}
diffuseColor.rgb = skin.col;`,
    roughnessmap_fragment: "roughnessFactor = skin.rough;",
    emissivemap_fragment: "totalEmissiveRadiance = skin.glow;",
  }, uniforms) as THREE.MeshStandardMaterial);
  return { ground, house };
};
