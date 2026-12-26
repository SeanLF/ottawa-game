import * as THREE from "three";
import { unpack } from "../packed/packed";
import rows from "./heads.json";

/** What a head shows from close by: `uHead` holds slope, shine and the light that the sheet of the person has lost, `uClose` is 0 until it is there. With `uOval` it goes only as far as the face, because the hair around it may be somebody else's. */
export interface Head { uHead: THREE.IUniform<THREE.Texture | null>; uClose: THREE.IUniform<number>; uOval: THREE.IUniform<number>; /** It is his own, which nobody may take back. */ kept: boolean }
export const REACH = rows.reach;
const f = (v: number): string => v.toFixed(5), [x0, y0, x1, y1] = rows.window;
const blank = new THREE.DataTexture(new Uint8Array([128, 128, 0, 128]), 1, 1);
blank.needsUpdate = true;
export const headOf = (kept = false): Head => ({ uHead: { value: blank }, uClose: { value: 0 }, uOval: { value: 0 }, kept });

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

const PARTS = `uniform sampler2D uHead; uniform float uClose, uOval;
float pored = 0.0, wet = 0.0; vec4 skinned = vec4(0.5, 0.5, 0.0, 0.5); vec2 faceAt = vec2(0.0);`;
/** The head has the right third of the sheet, its upper half. */
const COLOUR = `
if (uClose > 0.0) {
  faceAt = (vMapUv - vec2(0.66667, 0.0)) * vec2(3.0, 2.0);
  vec2 inside = (faceAt - vec2(${f(x0)}, ${f(y0)})) / vec2(${f(x1 - x0)}, ${f(y1 - y0)}), rim = min(inside, 1.0 - inside);
  skinned = texture2D(uHead, inside);
  if (vGarb < 0.5 && faceAt.x > 0.0 && faceAt.y < 1.0) {
    float close1 = uClose * (1.0 - smoothstep(${f(rows.reach * 0.55)}, ${f(rows.reach)}, length(vViewPosition)));
    pored = close1 * smoothstep(0.0, 0.08, min(rim.x, rim.y));
    if (uOval > 0.5) pored *= 1.0 - smoothstep(0.72, 1.0, length((faceAt - vec2(0.5, 0.355)) / vec2(0.165, 0.185)));
    wet = close1 * (1.0 - smoothstep(0.052, 0.066, length(faceAt - vec2(${f(rows.iris[0])}, ${f(rows.iris[1])}))));
    diffuseColor.rgb *= exp2((skinned.a - 0.5) * ${f(2 * rows.stops)} * pored);
  }
}`;
const SLOPE = `
if (pored > 0.0) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 tx = dFdx(faceAt), ty = dFdy(faceAt);
  vec3 a1 = cross(py, normal), a0 = cross(normal, px), along = a1 * tx.x + a0 * ty.x, down = a1 * tx.y + a0 * ty.y; float most = max(dot(along, along), dot(down, down)), by = most == 0.0 ? 0.0 : inversesqrt(most);
  vec2 lean = (skinned.rg * 2.0 - 1.0) * ${f(rows.depth)} * pored;
  normal = normalize(along * by * lean.x + down * by * lean.y * ${f(rows.down)} + normal * sqrt(max(0.05, 1.0 - dot(lean, lean))));
}`;
const SHINE = `
if (pored > 0.0) roughnessFactor = mix(roughnessFactor, mix(${f(rows.dull)}, ${f(rows.oily)}, clamp(skinned.b * ${f(rows.shine)}, 0.0, 1.0)), pored);
roughnessFactor = mix(roughnessFactor, 0.09, wet);`;
/** Light goes a little way through skin: past the edge of the shade it is red. An eye shows the sky above it. */
const GLOW = `
#if NUM_DIR_LIGHTS > 0
if (pored > 0.0) { vec3 wide = vec3(${rows.through.map(f).join()}); float lit = dot(geometryNormal, directLight.direction); reflectedLight.directDiffuse += (clamp((lit + wide) / (1.0 + wide), 0.0, 1.0) / (1.0 + wide) - clamp(lit, 0.0, 1.0)) * pored * directLight.color * BRDF_Lambert(material.diffuseColor); }
#endif
if (wet > 0.0) { vec3 sky = reflect(-geometryViewDir, geometryNormal); float up = (vec4(sky, 0.0) * viewMatrix).y; reflectedLight.indirectSpecular += wet * smoothstep(0.25, 0.62, up) * ${f(rows.glint)} * ambientLightColor; }`;
/** Adds all that to the picture of a person, after his clothes. */
export const faced = (s: { fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, head: Head): void => {
  Object.assign(s.uniforms, { uHead: head.uHead, uClose: head.uClose, uOval: head.uOval });
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${PARTS}`).replace("#include <map_fragment>", `#include <map_fragment>${COLOUR}`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>${SLOPE}`).replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>${SHINE}`).replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>${GLOW}`);
};
