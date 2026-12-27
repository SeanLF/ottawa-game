import * as THREE from "three";
import { spare, tablet } from "../detail/settings";
import { GAP, OVAL } from "./join.ts";
import rows from "./parts.json" with { type: "json" };
import type { Inks } from "./inks.ts";

/** His sheet in pixels. Two bodies, a neck and a head share it, so it is wider than those of the library. */
const WIDE = 3072,
  TALL = 1024;
const {
    cells,
    neck: [HIGH, LOW],
    face: FACE,
    iris: IRIS,
    cut: CUT,
    columns,
  } = rows,
  FINE = 1024,
  [fx, fy] = [
    Math.round(FACE[2] * FINE) - Math.round(FACE[0] * FINE),
    Math.round(FACE[3] * FINE) - Math.round(FACE[1] * FINE),
  ],
  eye = Math.round(2 * IRIS[2] * FINE),
  STRIP = Math.round(LOW * 512) - Math.round(HIGH * 512);
const f = (v: number): string => v.toFixed(6),
  v2 = (a: number, b: number): string => `vec2(${f(a)}, ${f(b)})`;
/** One picture of a file that holds several side by side: where it begins and how large it is, in shares of the file. */
const pane = (wide: number, tall: number, x: number, y: number, w: number, h: number): string =>
  `${v2(x / wide, y / tall)}, ${v2(w / wide, h / tall)}, ${v2(0.5 / w, 0.5 / h)}`;
const FACES = 2 * fx + eye,
  BODY = [1536, FINE + STRIP] as const;
const fragment = `
precision highp float;
uniform sampler2D uFace, uHair, uTop, uTrousers, uIris, uBeard; uniform vec3 uSkin, uCheeks[3], uPalms[2], uHairInk, uLocks, uTopInk, uTrousersInk; uniform vec4 uRefs; uniform vec3 uDyes; uniform vec2 uStrands, uBrown; uniform float uBeardRef, uCovers; uniform vec4 uCloth; uniform vec3 uMeets[${columns}];
varying vec2 vAt; const vec3 LIGHT = vec3(0.30, 0.59, 0.11);
vec3 read(sampler2D t, vec2 from, vec2 size, vec2 rim, vec2 at) { return textureLod(t, from + clamp(at, rim, 1.0 - rim) * size, 0.0).rgb; }
float grey(vec3 c) { return c.g <= 0.0031308 ? c.g * 12.92 : 1.055 * pow(c.g, 1.0 / 2.4) - 0.055; }
vec3 skinOf(vec3 c, vec3 was) { return uSkin * pow(clamp(c / max(was, vec3(0.003)), 0.0, 4.0), vec3(0.92)); }
/** A palm is lighter than the back of the hand, but not by as much on every skin. */
vec3 handOf(vec3 c, vec3 was) { vec3 k = clamp(c / max(was, vec3(0.003)), 0.0, 4.0); return uSkin * pow(mix(k, 1.0 + (k - 1.0) * 0.45, step(1.0, k)), vec3(0.92)); }
vec3 dyed(vec3 c, float was, vec3 ink) { return ink * pow(clamp(dot(c, LIGHT) / max(was, 0.002), 0.0, 2.4), 0.9); }
/** Light on hair is added to it, not multiplied: else dark hair that turns grey has white streaks. Nor do the shadows of dark hair stay as deep in fair hair. */
vec3 combed(vec3 c, float was, vec3 ink) { float l = dot(c, LIGHT); return ink * min(pow(clamp(l / max(was, 0.002), 0.0, 2.4), 0.85 - 0.5 * smoothstep(0.03, 0.3, dot(ink, LIGHT) - was)), 1.0 + max(l - was, 0.0) / max(dot(ink, LIGHT), 0.004)); }
float cutAt(float u) { return ${f(CUT[0])} * uDyes.z + ${f(CUT[1])} * (1.0 - uDyes.z) + ${f(CUT[2])} * smoothstep(0.12, 0.42, 1.0 - 2.0 * abs(u - 0.5)); }
vec3 bodyAt(sampler2D t, vec2 at, vec3 palm, vec3 ink, float was, float side) {
  vec3 c = read(t, ${pane(...BODY, 0, 0, FINE, FINE)}, at); float cloth = clamp((grey(read(t, ${pane(...BODY, FINE, 0, 512, 512)}, at)) - 0.5) * 2.0 * side, 0.0, 1.0), skin = grey(read(t, ${pane(...BODY, FINE, 512, 512, 512)}, at));
  if (was > 0.0) c = mix(c, dyed(c, was, ink), cloth);
  return mix(c, handOf(c, palm), skin);
}
vec3 woven(vec3 c) { return uCloth.w > 0.0 ? dyed(c, uCloth.w, uCloth.rgb) : c; }
vec3 headAt(vec2 at) {
  vec3 c = textureLod(uHair, clamp(at, 0.0005, 0.9995) * vec2(${f(FINE)} / uStrands.y, 1.0), 0.5).rgb; float locks = grey(textureLod(uHair, vec2(${f(FINE + 1)} + clamp(at.x, 0.0, 1.0) * 510.0, 0.0) / vec2(uStrands.y, 1.0) + vec2(0.0, clamp(at.y, 0.001, 0.998) * 0.5), 0.0).rgb), round1 = length((at - ${v2(IRIS[0], IRIS[1])}));
  float wound = uCovers < 0.5 || uCovers > 2.5 ? 0.0 : uCovers < 1.5 ? locks : grey(textureLod(uHair, vec2(${f(FINE + 1)} + clamp(at.x, 0.0, 1.0) * 510.0, 0.0) / vec2(uStrands.y, 1.0) + vec2(0.0, 0.5 + clamp(at.y, 0.002, 0.999) * 0.5), 0.0).rgb);
  if (wound > 0.0) { vec3 cloth = woven(c); if (wound > 0.99) return cloth; c = mix(c, cloth, wound); if (uCovers < 1.5) locks = 0.0; }
  if ((at.x < 0.17 && at.y > 0.62) || round1 < 0.066) {
    vec3 iris = read(uIris, ${pane(FACES, fy, 2 * fx, 0, eye, eye)}, (at - ${v2(IRIS[0] - IRIS[2], IRIS[1] - IRIS[2])}) / ${f(2 * IRIS[2])});
    return mix(c, iris * uBrown.y * mix(1.0, 0.95 - 0.4 * (1.0 - smoothstep(0.017, 0.022, round1)), uBrown.x), 1.0 - smoothstep(${f(IRIS[2] * 0.86)}, ${f(IRIS[2] * 0.98)}, round1));
  }
  vec2 inside = (at - ${v2(FACE[0], FACE[1])}) / ${v2(FACE[2] - FACE[0], FACE[3] - FACE[1])}; float own = 1.0 - smoothstep(0.72, 1.0, length((at - ${v2(OVAL[0], OVAL[1])}) / ${v2(OVAL[2], OVAL[3])}));
  vec3 skin = skinOf(c, uCheeks[1]);
  if (own > 0.0) skin = mix(skin, skinOf(read(uFace, ${pane(FACES, fy, 0, 0, fx, fy)}, inside), uCheeks[0]), own);
  vec3 hair = max(clamp((c - (1.0 - locks) * uCheeks[1]) / max(locks, 0.2), vec3(0.0), c), min(c, uLocks * 0.7)); // without the skin of its own head between the hairs
  vec3 all = mix(skin, uDyes.x > 0.5 ? combed(hair, uRefs.x, uHairInk) : hair, locks);
  if (own > 0.0 && uBeardRef > 0.0) { vec3 b = read(uBeard, ${pane(FACES, fy, 0, 0, fx, fy)}, inside); all = mix(all, uDyes.x > 0.5 ? combed(b, uBeardRef, uHairInk) : b, own * grey(read(uBeard, ${pane(FACES, fy, fx, 0, fx, fy)}, inside))); }
  return all;
}
vec3 neckAt(vec2 at) {
  if (at.y > ${f(GAP)}) return vec3(0.012);
  float d = at.y - cutAt(at.x), x = clamp(at.x * ${f(columns)} - 0.5, 0.0, ${f(columns - 1.001)}); int k = int(x); vec3 meets = mix(uMeets[k], uMeets[k + 1], fract(x));
  vec3 low = skinOf(read(uTop, ${pane(...BODY, 0, FINE, 512, STRIP)}, vec2(at.x, (at.y - ${f(HIGH)}) / ${f(LOW - HIGH)})), uCheeks[2]) * (1.0 + (meets - 1.0) * (1.0 - smoothstep(0.0, 0.14, d)));
  return d < -0.02 || d > 0.01 ? low : mix(headAt(at), low, smoothstep(-0.006, 0.01, d));
}
void main() {
  vec2 at = vAt; vec4 c = vec4(0.0, 0.0, 0.0, 1.0);
  if (at.x < ${f(cells.trousers[0])}) c.rgb = bodyAt(uTop, vec2((at.x - ${f(cells.top[0])}) / ${f(cells.top[1])}, at.y), uPalms[0], uTopInk, uRefs.z, 1.0);
  else if (at.x < ${f(cells.neck[0])}) c.rgb = bodyAt(uTrousers, vec2((at.x - ${f(cells.trousers[0])}) / ${f(cells.trousers[1])}, at.y), uPalms[1], uTrousersInk, uRefs.w, -1.0);
  else if (at.x < ${f(cells.head[0])}) c.rgb = neckAt(vec2(at.y, ${f(HIGH)} + (at.x - ${f(cells.neck[0])}) / ${f(cells.neck[1])} * ${f(LOW - HIGH)}));
  else if (at.y < 0.5) c.rgb = headAt(vec2((at.x - ${f(cells.head[0])}) / ${f(cells.head[1])}, at.y * 2.0));
  else if (uStrands.x > 0.0) {
    vec2 q = vec2((at.x - ${f(cells.head[0])}) / ${f(cells.head[1])}, at.y * 2.0 - 1.0);
    vec3 s = read(uHair, ${pane(2 * FINE + 512, FINE, FINE + 512, 0, FINE, FINE)}, q);
    c = vec4(uCovers > 0.5 ? woven(s) : uDyes.x > 0.5 ? combed(s, uStrands.x, uHairInk) : s, grey(read(uHair, ${pane(2 * FINE + 512, FINE, FINE, 512, 512, 512)}, q)));
  } else c.a = 0.0;
  gl_FragColor = c;
}`;
export const FILES = ["face", "hair", "top", "trousers", "iris", "beard"] as const;
export type Pictures = Record<(typeof FILES)[number], THREE.Texture>;
/** Paints his sheet on the graphics chip: one small pass for a change, and nothing in a frame after that. It is the same texture every time. */
export const painter = (renderer: THREE.WebGLRenderer) => {
  const one = <T>(value: T): { value: T } => ({ value }),
    vec = (): THREE.Vector3 => new THREE.Vector3(),
    none = new THREE.Texture();
  const uniforms = {
    uFace: one(none),
    uHair: one(none),
    uTop: one(none),
    uTrousers: one(none),
    uIris: one(none),
    uBeard: one(none),
    uSkin: one(vec()),
    uCheeks: one([vec(), vec(), vec()]),
    uPalms: one([vec(), vec()]),
    uHairInk: one(vec()),
    uLocks: one(vec()),
    uTopInk: one(vec()),
    uTrousersInk: one(vec()),
    uRefs: one(new THREE.Vector4()),
    uDyes: one(vec()),
    uStrands: one(new THREE.Vector2()),
    uBrown: one(new THREE.Vector2()),
    uBeardRef: one(0),
    uCovers: one(0),
    uCloth: one(new THREE.Vector4()),
    uMeets: one(Array.from({ length: columns }, vec)),
  };
  const scale = spare ? tablet.paintScale : 1,
    sheet = new THREE.WebGLRenderTarget(Math.round(WIDE * scale), Math.round(TALL * scale), {
      colorSpace: THREE.SRGBColorSpace,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      anisotropy: spare ? tablet.anisotropy : 8,
    }),
    eyes = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      fragmentShader: fragment,
      vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  quad.frustumCulled = false;
  const onto = <T>(work: () => T): T => {
    const was = renderer.getRenderTarget(),
      clears = renderer.autoClear;
    renderer.setRenderTarget(sheet);
    renderer.autoClear = false;
    try {
      return work();
    } finally {
      renderer.setRenderTarget(was);
      renderer.autoClear = clears;
    }
  };
  const ready = onto(() => renderer.compileAsync(quad, eyes));
  return {
    texture: sheet.texture,
    /** Before the first time, so that no frame waits for the shader. */ ready,
    paint: (pictures: Pictures, i: Inks): void => {
      for (const k of FILES) uniforms[`u${k[0].toUpperCase()}${k.slice(1)}` as "uFace"].value = pictures[k];
      uniforms.uSkin.value.fromArray(i.skin);
      i.cheeks.forEach((c, k) => {
        uniforms.uCheeks.value[k].fromArray(c);
      });
      i.palms.forEach((c, k) => {
        uniforms.uPalms.value[k].fromArray(c);
      });
      i.meets.forEach((c, k) => {
        uniforms.uMeets.value[k].fromArray(c);
      });
      uniforms.uHairInk.value.fromArray(i.hair ?? [0, 0, 0]);
      uniforms.uLocks.value.fromArray(i.locks);
      uniforms.uTopInk.value.fromArray(i.top?.ink ?? [0, 0, 0]);
      uniforms.uTrousersInk.value.fromArray(i.trousers?.ink ?? [0, 0, 0]);
      uniforms.uRefs.value.set(i.hairWas, 0, i.top?.was ?? 0, i.trousers?.was ?? 0);
      uniforms.uDyes.value.set(i.hair ? 1 : 0, 0, i.hers ? 1 : 0);
      uniforms.uStrands.value.set(i.strandsWere, i.strandsWere > 0 ? 2 * FINE + 512 : FINE + 512);
      uniforms.uBrown.value.set(i.brown ? 1 : 0, i.eyes);
      uniforms.uBeardRef.value = i.beardWas;
      uniforms.uCovers.value = i.covers;
      uniforms.uCloth.value.set(...(i.cloth?.ink ?? ([0, 0, 0] as const)), i.cloth?.was ?? 0);
      onto(() => {
        renderer.render(quad, eyes);
      });
      for (const k of FILES) uniforms[`u${k[0].toUpperCase()}${k.slice(1)}` as "uFace"].value = none;
    },
  };
};
