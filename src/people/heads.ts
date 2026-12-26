import * as THREE from "three";
import { unpack } from "../packed/packed";
import { type FineUniforms, fineUniforms } from "./fine";
import rows from "./heads.json";

/** What a head shows from close by: `uHead` holds slope, shine and the light that the sheet of the person has lost, `uClose` is 0 until it is there. With `uOval` it goes only as far as the face, because the hair around it may be somebody else's. */
export interface Head { uHead: THREE.IUniform<THREE.Texture | null>; uClose: THREE.IUniform<number>; uOval: THREE.IUniform<number>; /** The fine face, see fine.ts. */ fine: FineUniforms; /** It is his own, which nobody may take back. */ kept: boolean }
export const REACH = rows.reach;
const f = (v: number): string => v.toFixed(5), [x0, y0, x1, y1] = rows.window;
const blank = new THREE.DataTexture(new Uint8Array([128, 128, 0, 128]), 1, 1);
blank.needsUpdate = true;
export const headOf = (kept = false): Head => ({ uHead: { value: blank }, uClose: { value: 0 }, uOval: { value: 0 }, fine: fineUniforms(), kept });

const held = new Map<string, { head: Promise<THREE.Texture>; users: Set<Head>; at: number; there: boolean }>();
/** Lends the picture of a face, and takes back the one that nobody has come close to for longest. None goes while it is on its way or in sight: asked for again too soon it would come twice, and in a full room every one of them all the time. */
export const lends = (id: string, to: Head): void => {
  const now = performance.now(), had = held.get(id);
  let spare: string | null = null;
  if (!had && !to.kept) {
    const loose = [...held].filter(([, h]) => ![...h.users].some((u) => u.kept));
    if (loose.length >= rows.kept) {
      const idle = loose.filter(([, h]) => h.there && now - h.at > rows.rests);
      if (!idle.length) return;
      [spare] = idle.reduce((a, b) => (b[1].at < a[1].at ? b : a));
    }
  }
  const one = had ?? { head: unpack(`/models/folk/${rows.files}-${id}.ktx2`), users: new Set<Head>(), at: 0, there: false };
  one.at = now;
  if (one.users.has(to)) return;
  one.users.add(to);
  held.set(id, one);
  one.head.then((t) => { one.there = true; if (one.users.has(to)) { to.uHead.value = t; to.uClose.value = 1; } }, (e: unknown) => { console.warn("a face stays plain", id, String(e)); });
  const gone = spare === null ? undefined : held.get(spare);
  if (spare === null || !gone) return;
  held.delete(spare);
  for (const u of gone.users) { u.uHead.value = blank; u.uClose.value = 0; }
  gone.users.clear();
  gone.head.then((t) => { t.dispose(); }, () => undefined);
};
/** He has another face now. */
export const leaves = (id: string, from: Head): void => { held.get(id)?.users.delete(from); from.uHead.value = blank; from.uClose.value = 0; };

const PARTS = `uniform sampler2D uHead, uSpan; uniform float uClose, uOval; flat varying float vBare;
#ifdef FINE
flat varying float vKind; varying float vShade; varying vec3 vBall; flat varying vec2 vEyes; varying vec3 vAxis; varying vec3 vAside;
#endif
float pored = 0.0, wet = 0.0; vec4 skinned = vec4(0.5, 0.5, 0.0, 0.5); vec2 faceAt = vec2(0.0), eyeAt = vec2(0.0);
/** The threads of an iris: light and dark by the way round, and wavering outwards. */
float threadAt(float turn, float many, float out1) { float at = (turn * 0.159155 + 0.5) * many, i = floor(at), f = at - i, seed = floor(out1); f = f * f * (3.0 - 2.0 * f); vec4 q = fract(sin(vec4(mod(i, many), mod(i + 1.0, many), mod(i, many) + 57.0 * seed, mod(i + 1.0, many) + 57.0 * seed) * 12.9898) * 43758.5453); return mix(mix(q.x, q.y, f), mix(q.z, q.w, f), 0.35); }`;
/** The head has the right third of the sheet, its upper half. */
const COLOUR = `
faceAt = (vMapUv - vec2(0.66667, 0.0)) * vec2(3.0, 2.0);
#ifdef FINE
bool old = vKind < 0.5;
#else
const bool old = true;
#endif
if (old && vBare > 0.5 && vGarb < 0.5 && faceAt.x > 0.0 && faceAt.y < 1.0) { vec2 row = texture2D(uSpan, vec2(0.5, faceAt.y)).rg, column = texture2D(uSpan, vec2(0.5, faceAt.x)).ba; if ((faceAt.x > row.x && faceAt.x < row.y && faceAt.y > column.x && faceAt.y < column.y) || (faceAt.y > 0.86 && faceAt.x > 0.2 && faceAt.x < 0.33)) discard; }
if (uClose > 0.0) {
  vec2 inside = (faceAt - vec2(${f(x0)}, ${f(y0)})) / vec2(${f(x1 - x0)}, ${f(y1 - y0)}), rim = min(inside, 1.0 - inside);
  skinned = texture2D(uHead, inside);
  if (vGarb < 0.5 && faceAt.x > 0.0 && faceAt.y < 1.0) {
    float close1 = uClose * (1.0 - smoothstep(${f(rows.reach * 0.55)}, ${f(rows.reach)}, length(vViewPosition)));
    pored = close1 * smoothstep(0.0, 0.08, min(rim.x, rim.y));
    if (uOval > 0.5) pored *= 1.0 - smoothstep(0.72, 1.0, length((faceAt - vec2(0.5, 0.355)) / vec2(0.165, 0.185)));
    wet = close1 * (1.0 - smoothstep(0.052, 0.066, length(faceAt - vec2(${f(rows.iris[0])}, ${f(rows.iris[1])}))));
    diffuseColor.rgb *= exp2((skinned.a - 0.5) * ${f(2 * rows.stops)} * pored);
  }
}
#ifdef FINE
if (vKind > 1.5) {
  vec3 d = normalize(vBall), way = normalize(vAxis), side = normalize(vAside), to = normalize(vViewPosition); to -= way * dot(to, way);
  float a = cos(vEyes.x), b = sin(vEyes.x); d = vec3(a * d.x - b * d.z, d.y, b * d.x + a * d.z); a = cos(vEyes.y); b = sin(vEyes.y); eyeAt = vec2(d.x, a * d.y - b * d.z);
  vec2 deep = eyeAt - vec2(dot(to, side), dot(to, cross(way, side))) * ${f(rows.eye.deep)} * (1.0 - smoothstep(${f(rows.eye.iris * 0.7)}, ${f(rows.eye.iris * 1.05)}, length(eyeAt)));
  float far = length(deep), turn = atan(deep.y, deep.x), soft = fwidth(length(eyeAt)) + 0.008, ray = 0.5 * threadAt(turn, 38.0, far * 9.0) + 0.5 * threadAt(turn + far, 90.0, far * 5.0);
  vec3 iris = texture2D(map, (vec2(2.263, 0.927) + deep * ${f(rows.eye.scale)}) / vec2(3.0, 2.0)).rgb, white = texture2D(map, (vec2(2.263, 0.927) + eyeAt * (${f(rows.eye.clean)} / max(length(eyeAt), 0.001)) * ${f(rows.eye.scale)}) / vec2(3.0, 2.0)).rgb;
  white = mix(vec3(dot(white, vec3(0.2126, 0.7152, 0.0722))), white, 0.7) * mix(vec3(1.0), vec3(1.0, 0.82, 0.77), smoothstep(0.55, 0.95, abs(d.x)));
  iris *= ${f(rows.eye.light)} * (0.55 + 0.95 * ray) * (1.0 - 0.6 * smoothstep(${f(rows.eye.iris * 0.72)}, ${f(rows.eye.iris)}, far)); iris *= smoothstep(${f(rows.eye.pupil)} - soft, ${f(rows.eye.pupil)} + soft, far);
  diffuseColor = vec4(mix(iris, white * ${f(rows.eye.white)}, smoothstep(${f(rows.eye.iris)} - soft - 0.012, ${f(rows.eye.iris)} + soft + 0.012, length(eyeAt))), 1.0); pored = 0.0; wet = 1.0;
}
#endif`;
const SLOPE = `
#ifdef FINE
if (vKind > 1.5) { vec3 way = normalize(vAxis); normal = normalize(vNormal); float white1 = smoothstep(${f(rows.eye.iris * 0.95)}, ${f(rows.eye.iris * 1.2)}, length(eyeAt)); normal = normalize(normal + way * ${f(rows.eye.even)} * white1 + (normal - way * dot(normal, way)) * ${f(rows.eye.bulge)} * (1.0 - smoothstep(${f(rows.eye.iris * 0.95)}, ${f(rows.eye.iris * 1.15)}, length(eyeAt)))); }
#endif
if (pored > 0.0) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 tx = dFdx(faceAt), ty = dFdy(faceAt);
  vec3 a1 = cross(py, normal), a0 = cross(normal, px), along = a1 * tx.x + a0 * ty.x, down = a1 * tx.y + a0 * ty.y; float most = max(dot(along, along), dot(down, down)), by = most == 0.0 ? 0.0 : inversesqrt(most);
  vec2 lean = (skinned.rg * 2.0 - 1.0) * ${f(rows.depth)} * pored;
  normal = normalize(along * by * lean.x + down * by * lean.y * ${f(rows.down)} + normal * sqrt(max(0.05, 1.0 - dot(lean, lean))));
}`;
const SHINE = `
if (pored > 0.0) roughnessFactor = mix(roughnessFactor, mix(${f(rows.dull)}, ${f(rows.oily)}, clamp(skinned.b * ${f(rows.shine)}, 0.0, 1.0)), pored);
roughnessFactor = mix(roughnessFactor, 0.09, wet);`;
/** Light goes a little way through skin: past the edge of the shade it is red. A face close by gets a little soft light from above the one who looks, or it is flat in the shade. An eye shows the sky above it. */
const GLOW = `
#if NUM_HEMI_LIGHTS > 0
vec3 above = hemisphereLights[0].skyColor;
#else
vec3 above = ambientLightColor;
#endif
#if NUM_DIR_LIGHTS > 0
if (pored > 0.0) { vec3 wide = vec3(${rows.through.map(f).join()}); float lit = dot(geometryNormal, directLight.direction); reflectedLight.directDiffuse += (clamp((lit + wide) / (1.0 + wide), 0.0, 1.0) / (1.0 + wide) - clamp(lit, 0.0, 1.0)) * pored * directLight.color * BRDF_Lambert(material.diffuseColor); }
#endif
if (pored > 0.0) { vec3 from = normalize(geometryViewDir + 0.6 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz + vec3(0.4, 0.0, 0.0)); reflectedLight.indirectDiffuse += pored * ${f(rows.soft)} * max(0.0, dot(geometryNormal, from)) * above * BRDF_Lambert(material.diffuseColor); }
if (wet > 0.0) { vec3 sky = reflect(-geometryViewDir, geometryNormal); float up = (vec4(sky, 0.0) * viewMatrix).y; reflectedLight.indirectSpecular += wet * smoothstep(0.25, 0.62, up) * ${f(rows.glint)} * above; }`;
/** Under the lids, in the nostrils and between the lips less light comes in; the lids shade an eye from the sun too, and most of the room that a wet eye would mirror is hidden from it. */
const SHADED = `
#ifdef FINE
if (vKind > 0.5) { float open = vKind > 1.5 ? mix(${f(rows.eye.shade)}, 1.0, smoothstep(0.15, 0.85, vShade)) : mix(1.0, vShade, ${f(rows.hollows)}); reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= vKind > 1.5 ? open * ${f(rows.eye.mirror)} : open; reflectedLight.directDiffuse *= vKind > 1.5 ? open : 1.0; }
#endif`;
/** Adds all that to the picture of a person, after his clothes. */
export const faced = (s: { fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, head: Head): void => {
  Object.assign(s.uniforms, { uHead: head.uHead, uClose: head.uClose, uOval: head.uOval }, head.fine);
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${PARTS}`).replace("#include <map_fragment>", `#include <map_fragment>${COLOUR}`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>${SLOPE}`).replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>${SHINE}`).replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>${GLOW}`).replace("#include <aomap_fragment>", `#include <aomap_fragment>${SHADED}`);
};
