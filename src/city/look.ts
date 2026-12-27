import * as THREE from "three";
import { CELL, patch } from "../core/core";
import { fallen, lawn, mown } from "../green/lawn";
import { WET, WETTED } from "../neon/shader";
import { FIELDS } from "../old/fields";
import { TOWN, townly } from "../old/limits";
import type { Roads } from "../old/ground";
import { EARTH, GROUND, RELIEF } from "../old/shader";
import { slush } from "../winter/slush";
import { away, close } from "./near";
import { shoulder, shoulderBody, shoulderHead } from "./shoulder";
import { slope } from "./slope";
import * as paved from "../stone/stone";
import type { Block } from "./block";

const BARE = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat);
BARE.needsUpdate = true;
/** Reads a picture of a block and runs straight on past its last texel. Held at the border, as the card does it, every slanting kerb jumps 0.3 m where two blocks meet. */
const onward =
  "vec3 onward(sampler2D of, vec2 at) { vec2 rim = 0.5 / vec2(textureSize(of, 0)), held = clamp(at, rim, 1.0 - rim); vec3 here = texture2D(of, held).rgb; return held == at ? here : 2.0 * here - texture2D(of, 2.0 * held - at).rgb; }";
const material = (
  tile: Pick<Block, "i" | "j" | "air" | "haveAir" | "grain" | "kerb">,
  mask: THREE.Texture,
  roads: Roads,
  laid: Record<string, THREE.IUniform>,
) =>
  patch(
    Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.95 }), { defines: { ...WET } }),
    "ground",
    `attribute float drop, shade; ${paved.vertexHead} ${shoulderHead} varying vec2 vAt; varying vec2 vUv1; varying vec3 vRise; uniform vec2 corner;`,
    `${paved.vertexBody} ${shoulderBody} vRise = vec3(position.y, drop, shade); vAt = vec2(position.x, -position.z); vUv1 = (vAt - corner) / 128.0;`,
    "varying float vBeside; varying vec2 vAt; varying vec2 vUv1; varying vec3 vRise; uniform sampler2D air; uniform sampler2D mask; uniform sampler2D drive; uniform sampler2D pave; uniform float kerb; uniform float haveAir; uniform vec2 grain; uniform float townly;" +
      onward +
      EARTH +
      TOWN +
      FIELDS +
      slush +
      slope +
      paved.stone +
      mown +
      fallen,
    {
      color_fragment: `
vec3 m = texture2D(mask, vUv1).rgb; if (m.b > 0.512) discard; float wob = (fbm(vAt * 0.45) - 0.5) * 0.9, way1 = (m.r - 0.502) * 15.94, apron = min((m.g - 0.502) * 15.94 + wob, (0.502 - onward(drive, vUv1).b) * 15.94), wetd = (m.b - 0.502) * 15.94, wet = smoothstep(-0.12, 0.12, wetd + wob * 0.4), dr = dreamAt(vAt);
vec3 real = mix(vec3(0.16), texture2D(air, vUv1).rgb, haveAir); float green = smoothstep(0.004, 0.03, real.g - max(real.r, real.b) * 0.99); float grey = dot(real, vec3(0.35, 0.45, 0.2)); real = mix(real, grey * vec3(1.03, 1.0, 0.95), 0.75 * (1.0 - green)); real = pow(real, vec3(0.72)) * 0.78 * vec3(1.10, 1.0, 0.84);
vec3 calm = texture2D(air, vUv1, 4.5).rgb; float away1 = ${away}, close = ${close}, known = 1.0 - smoothstep(260.0, 620.0, away1), lane1 = (onward(drive, vUv1).r - 0.50196) * kerb, side1 = (onward(pave, vUv1).r - 0.50196) * 3.984375, sod = smoothstep(-0.15, 0.15, (onward(drive, vUv1).g - 0.502) * 15.94 + wob * 0.3), road = smoothstep(-0.04, 0.04, lane1), rim = smoothstep(-0.20, -0.16, lane1) * (1.0 - road), paved = smoothstep(-0.04, 0.04, side1), walk = max(max(paved, smoothstep(-0.05, 0.05, (m.g - 0.502) * 15.94) * (1.0 - green)), 0.85 * (1.0 - green)) * (1.0 - road); float tone = clamp(dot(calm, vec3(0.33)), 0.10, 0.5);
vec2 set = vec2(dot(vAt, grain), dot(vAt, vec2(-grain.y, grain.x))); float grit = mix(0.5, noise2(vAt * 34.0) * 0.5 + noise2(vAt * 90.0) * 0.5, close), patch1 = smoothstep(0.55, 0.58, noise2(floor(set * vec2(0.21, 0.34)) * 7.7)) * close; vec3 tarmac = vec3(0.16, 0.158, 0.155) * (0.75 + tone * 0.9) * (0.82 + 0.36 * grit) * (1.0 - 0.13 * patch1); tarmac = mix(tarmac, vec3(0.62, 0.60, 0.55), 0.8 * smoothstep(0.10, 0.22, dot(texture2D(air, vUv1).rgb - calm, vec3(0.33))) * step(abs(real.r - real.b), 0.2));
vec2 pav = set / 1.5, pf = fract(pav); float ps = fwidth(pav.x) + 0.006, pj = 1.0 - box1(0.012, 0.988, pf.x, ps) * box1(0.012, 0.988, pf.y, ps); vec3 paving = vec3(0.34, 0.33, 0.31) * (0.70 + tone * 0.7) * (0.9 + 0.14 * hash2(floor(pav)) + 0.10 * (grit - 0.5)); paving = mix(paving, vec3(0.14), pj * 0.7); paving = mix(paving, vec3(0.40, 0.39, 0.37) * (0.85 + 0.2 * grit), rim);
sod *= 1.0 - paved; green = max(green, sod) * (1.0 - paved); walk *= 1.0 - sod; ${shoulder} if (sod > 0.01 && dr < 0.99) real = mix(real, mown(vAt, mix(real, vec3(0.146, 0.216, 0.060) * (0.65 + tone * 1.3), 0.75), (onward(drive, vUv1).g - 0.502) * 15.94, grain, cameraPosition - vec3(vAt.x, vRise.x, -vAt.y)), sod); vec3 turf = real * (sod > 0.99 ? 1.05 : mix(0.70 + 0.35 * noise2(vAt * 9.0) + 0.35 * noise2(vAt * 28.0), 1.05, sod)); real = mix(real, mix(mix(mix(real, turf, green), paving, walk), tarmac, max(road, hard)), max(close * 0.92, known * 0.85 * max(max(road, paved), hard)));${GROUND}
float g1 = fbm(vAt * 0.9), g2 = noise2(vAt * 7.0); vec3 lawn = mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), g1 * 0.55 + g2 * 0.25 + 0.125); if (dr > 0.01) lawn *= grained(vAt, fwidth(vAt.x) + fwidth(vAt.y), smoothstep(0.55, 0.68, g1));
float way = smoothstep(-0.05, 0.05, way1), kerb = smoothstep(-0.22, -0.17, way1) * (1.0 - way);
float laying = dr * max(max(way, kerb), smoothstep(-0.04, 0.04, apron)); Stone laid = Stone(vec3(0.4), 1.0, vec2(0.0), 0.9, 0.0); if (laying > 0.0) laid = stoneOn(vAt, max(way1, way < 0.5 ? apron : 0.0), 1.0 - step(0.5, way), wetd); vec3 stone = laid.rgb, slab = laid.rgb;
vec3 dreamy = mix(lawn, slab, smoothstep(-0.04, 0.04, apron)); dreamy = mix(dreamy, laid.rgb * 1.12, kerb); dreamy = mix(dreamy, stone, way);
dreamy = mix(dreamy, vec3(0.20, 0.17, 0.11) * (0.7 + 0.6 * g2), smoothstep(-2.6, -0.3, wetd + wob * 1.5) * (1.0 - way));
vec3 land = mix(real, dreamy, smoothstep(0.1, 0.8, dr)); float leafy1 = max(green * (1.0 - road), dr * (1.0 - way)); land *= mix(vec3(1.0), mix(vec3(1.18, 0.98, 0.62), vec3(0.88, 1.10, 0.80), step(uSeason.y, uSeason.z)), leafy1 * 0.75 * max(uSeason.y, uSeason.z)); if (uSeason.y > 0.02) { vec4 leaf = fallen(vAt, mix(max(walk, road), way, dr)); land = mix(land, leaf.rgb, leaf.a * uSeason.y * close); } land = mix(land, straw(land, vAt), 0.94 * uGarden.x * mix(green * (1.0 - road) * (1.0 - walk), (1.0 - way) * (1.0 - kerb) * (1.0 - smoothstep(-0.04, 0.04, apron)), dr)); float glaze = 0.95; ploughed = way * 0.45 * dr; float melt = 0.0;
if (uSeason.x > 0.1) { Ice ice = iceOn(vAt, vec3(0.16, 0.158, 0.155) * (0.80 + 0.36 * grit), lane1); float lies = smoothstep(0.1, 0.7, uSeason.x) * (1.0 - dr), icy = smoothstep(-0.10, 0.45, lane1 + (noise2(vAt * 1.9) - 0.5) * 0.5) * lies, trod = ice.tread * (1.0 - road) * lies; land = mix(land, ice.rgb, icy); glaze = mix(glaze, ice.rough, icy); land = mix(land, mix(paving * 0.55, vec3(0.50, 0.52, 0.55), 0.55 + 0.45 * noise2(vAt * 5.0)) * (0.86 + 0.2 * grit), trod); float scraped = ice.fresh * (1.0 - road) * lies; land = mix(land, paving * (0.40 + 0.16 * grit) + vec3(0.34) * smoothstep(0.80, 0.95, noise2(vAt * vec2(23.0, 21.0))) * 0.6, scraped * 0.9); glaze = mix(glaze, 0.45, scraped); ploughed = max(ploughed, max(icy, max(trod, scraped)));
  if (dr > 0.0) { float deep = smoothstep(0.1, 0.7, uSeason.x) * dr, firm = max(way, smoothstep(-0.3, 0.3, apron)), ragged = warmAt(vAt) * firm + (noise2(vAt * 0.8) - 0.5) * 0.36 + (noise2(vAt * 3.7) - 0.5) * 0.16; melt = smoothstep(0.42, 0.62, ragged) * deep; float fringe = smoothstep(0.24, 0.44, ragged) * (1.0 - smoothstep(0.50, 0.72, ragged)) * deep, damp = melt * (0.55 + 0.45 * noise2(vAt * 0.6)), packed = max(ice.tread * (0.55 + 0.3 * noise2(vAt * 2.3)), ice.fresh) * deep * (1.0 - melt);
  land = mix(land, mix(vec3(0.60, 0.64, 0.70) * (0.84 + 0.2 * grit), stone * 0.62, ice.fresh * firm * 0.8), packed); land = mix(land, land * 0.60, damp); land = mix(land, vec3(0.50, 0.56, 0.62) * (0.8 + 0.3 * grit), fringe * 0.75); glaze = mix(glaze, 0.34, max(damp * 0.8, fringe)); ploughed = max(ploughed, max(max(melt, fringe * 0.94), packed)); } }
if (vRise.z > 0.0) { float soft1 = mix(green * (1.0 - road) * (1.0 - walk), (1.0 - way) * (1.0 - kerb) * (1.0 - smoothstep(-0.04, 0.04, apron)), smoothstep(0.1, 0.8, dr)); land = mix(land, gravel(vec3(vAt.x, vRise.x, -vAt.y), g1, g2), soft1 * smoothstep(0.15, 0.6, vRise.z + (g2 - 0.5) * 0.3)); ploughed = max(ploughed, smoothstep(0.1, 0.7, vRise.z + (g2 - 0.5) * 0.3)); }
vec3 upG = inverseTransformDirection(normalize(vNormal), viewMatrix), upB = upG; float slant = slantOf(upG.y);
if (slant > 0.0) {
  vec3 grass = mix(mix(vec3(0.115, 0.175, 0.055), vec3(0.20, 0.25, 0.085), fbm(vAt * 0.12)) * (0.65 + tone * 1.3), mix(vec3(0.075, 0.135, 0.03), vec3(0.24, 0.31, 0.085), g1), smoothstep(0.1, 0.8, dr)); grass *= mix(vec3(1.0), mix(vec3(1.18, 0.98, 0.62), vec3(0.88, 1.10, 0.80), step(uSeason.y, uSeason.z)), 0.75 * max(uSeason.y, uSeason.z)); grass = mix(grass, straw(grass, vAt + vRise.x * vec2(0.7, 0.4)), 0.94 * uGarden.x);
  Bank bank = bankOn(vec3(vAt.x, vRise.x, -vAt.y), upG, grass, dr, vRise.y, vRise.z, distance(vAt, uMe.xy)); land = mix(land, bank.rgb, slant); glaze = mix(glaze, bank.rough, slant); ploughed = mix(ploughed, 1.0, slant); upB = normalize(mix(upG, bank.up, slant));
}
 vec2 wv = vAt * 0.55 + uT * vec2(0.12, 0.09); float ripple = noise2(wv) + 0.5 * noise2(wv * 2.7 - uT * 0.1);
drains = green * (1.0 - road) * (1.0 - walk) * (1.0 - wet); diffuseColor.rgb = mix(land, mix(vec3(0.035, 0.075, 0.075), vec3(0.05, 0.11, 0.10), ripple), wet);`,
      roughnessmap_fragment: "roughnessFactor = mix(mix(glaze, laid.rough, laying * (1.0 - melt)), 0.07, wet);",
      emissivemap_fragment:
        "totalEmissiveRadiance += frontLight(vAt); float localN = neonHere(vAt).x; if (localN > 0.004) { float pxN = fwidth(lane1) + 0.004, lineN = smoothstep(-0.10 - pxN, -0.09, lane1) * (1.0 - smoothstep(-0.05, -0.04 + pxN, lane1)) * (1.0 - smoothstep(0.10, 0.45, pxN)) * step(0.5, noise2(vAt * 0.011 + 3.0) + 0.12) * step(0.12, textureLod(uNeonMap, (vAt - uNeonBox.xy) * uNeonBox.z, 0.0).a); totalEmissiveRadiance += vec3(0.20, 0.85, 0.82) * lineN * 0.32 * localN * (1.0 - wet); }",
      normal_fragment_maps:
        RELIEF +
        paved.relief +
        "if (slant > 0.0) normal = normalize((viewMatrix * vec4(upB, 0.0)).xyz); if (wet > 0.5) { float e = 0.35; normal = normalize(normal + (viewMatrix * vec4((noise2(wv * 1.6 + vec2(e, 0)) - noise2(wv * 1.6)) * 0.35, 0.0, (noise2(wv * 1.6 + vec2(0, e)) - noise2(wv * 1.6)) * 0.35, 0.0)).xyz); }",
    },
    {
      ...paved.uniforms,
      ...laid,
      ...WETTED,
      air: tile.air,
      grain1: lawn.grain,
      ...roads,
      kerb: { value: tile.kerb },
      mask: { value: mask },
      haveAir: tile.haveAir,
      townly: { value: townly(tile.i, tile.j) },
      grain: { value: new THREE.Vector2(Math.cos(tile.grain), Math.sin(tile.grain)) },
      corner: { value: new THREE.Vector2(tile.i * CELL, tile.j * CELL) },
    },
  );
/** The ground of a block. Its pictures of the roads can be exchanged, which src/old/ground.ts does in the 1890s. */
export const groundMaterial = (
  tile: Parameters<typeof material>[0],
  mask: THREE.Texture,
  drive: THREE.Texture,
  pave: THREE.Texture | null,
  laid: Record<string, THREE.IUniform>,
) => {
  const roads: Roads = { drive: { value: drive }, pave: { value: pave ?? BARE } },
    m = material(tile, mask, roads, laid);
  m.userData.roads = roads;
  return m;
};
