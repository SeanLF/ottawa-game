import * as THREE from "three";
import { attribute, cameraPosition, dot, float, mix, mod, normalize, smoothstep, step, uniform, vec3 } from "three/tsl";
import { billboard } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";
import { patch, uni } from "../core/core";
import { GRID, LETTERS, page } from "./ink";
import { clocks, PHASES } from "./phases";

const glsl = (c: readonly number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(", ")})`;
const GLYPHS = `
float rod(vec2 p, vec2 a, vec2 b, float r) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - r; }
float handAt(vec2 p) { float d = rod(p, vec2(-0.004, -0.045), vec2(0.004, -0.02), 0.042); d = min(d, rod(p, vec2(-0.030, 0.0), vec2(-0.036, 0.075), 0.0095)); d = min(d, rod(p, vec2(-0.010, 0.0), vec2(-0.011, 0.095), 0.0095)); d = min(d, rod(p, vec2(0.011, 0.0), vec2(0.014, 0.090), 0.0095)); d = min(d, rod(p, vec2(0.031, -0.01), vec2(0.037, 0.065), 0.0095)); return min(d, rod(p, vec2(-0.03, -0.05), vec2(-0.066, -0.005), 0.0105)); }
float manAt(vec2 p) { float d = length(p - vec2(0.004, 0.092)) - 0.0165; d = min(d, rod(p, vec2(0.0, 0.055), vec2(-0.002, 0.0), 0.0165)); d = min(d, rod(p, vec2(0.0, 0.0), vec2(0.022, -0.045), 0.010)); d = min(d, rod(p, vec2(0.022, -0.045), vec2(0.030, -0.100), 0.0095)); d = min(d, rod(p, vec2(-0.004, 0.0), vec2(-0.016, -0.05), 0.010)); d = min(d, rod(p, vec2(-0.016, -0.05), vec2(-0.044, -0.092), 0.0095)); d = min(d, rod(p, vec2(0.006, 0.058), vec2(0.040, 0.018), 0.008)); return min(d, rod(p, vec2(-0.008, 0.055), vec2(-0.040, 0.012), 0.008)); }
float standAt(vec2 p) { float d = length(p - vec2(0.0, 0.092)) - 0.0165; d = min(d, rod(p, vec2(0.0, 0.052), vec2(0.0, 0.002), 0.022)); d = min(d, rod(p, vec2(-0.011, -0.01), vec2(-0.012, -0.098), 0.0095)); d = min(d, rod(p, vec2(0.011, -0.01), vec2(0.012, -0.098), 0.0095)); d = min(d, rod(p, vec2(-0.033, 0.05), vec2(-0.036, -0.012), 0.0075)); return min(d, rod(p, vec2(0.033, 0.05), vec2(0.036, -0.012), 0.0075)); }
float digitAt(vec2 p, float n) { int k = int(n + 0.5), bits = k == 0 ? 119 : k == 1 ? 36 : k == 2 ? 93 : k == 3 ? 109 : k == 4 ? 46 : k == 5 ? 107 : k == 6 ? 123 : k == 7 ? 37 : k == 8 ? 127 : 111; float d = 1.0, w = 0.022, h = 0.036, r = 0.0062;
  if ((bits & 1) > 0) d = min(d, rod(p, vec2(-w, 2.0 * h), vec2(w, 2.0 * h), r)); if ((bits & 2) > 0) d = min(d, rod(p, vec2(-w, h * 0.2), vec2(-w, 1.8 * h), r)); if ((bits & 4) > 0) d = min(d, rod(p, vec2(w, h * 0.2), vec2(w, 1.8 * h), r)); if ((bits & 8) > 0) d = min(d, rod(p, vec2(-w, 0.0), vec2(w, 0.0), r));
  if ((bits & 16) > 0) d = min(d, rod(p, vec2(-w, -1.8 * h), vec2(-w, -h * 0.2), r)); if ((bits & 32) > 0) d = min(d, rod(p, vec2(w, -1.8 * h), vec2(w, -h * 0.2), r)); if ((bits & 64) > 0) d = min(d, rod(p, vec2(-w, -2.0 * h), vec2(w, -2.0 * h), r)); return d; }`;
const RGB = {
  red: [1, 0.012, 0.01],
  amber: [1, 0.42, 0.015],
  green: [0.02, 0.95, 0.42],
  hand: [1, 0.3, 0.03],
  man: [0.92, 0.96, 1],
} as const;
export const RED = glsl(RGB.red),
  AMBER = glsl(RGB.amber),
  GREEN = glsl(RGB.green),
  HAND = glsl(RGB.hand),
  MAN = glsl(RGB.man);
const SNOW = `vDye = dye; vTone = tone; vWeave = uv;
if (dye.a * 15.9375 > 12.99 && dye.a * 15.9375 < 13.99) { vec2 on = vec2(instanceMatrix[3].x, -instanceMatrix[3].z); float mine = snowH(floor(on * 7.0) + 0.5), lies = smoothstep(0.1, 0.7, uSeason.x) * (mine < 0.18 ? 0.25 : 0.55 + 0.45 * mine) * (1.0 - 0.35 * dreamAt(on)); if (lies < 0.01) transformed = vec3(0.0, -900.0, 0.0); else transformed.y += uv.y * lies; }`;
export const material = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }),
  "furniture",
  "attribute vec4 dye; attribute vec4 tone; attribute vec2 uv; varying vec4 vDye; varying vec4 vTone; varying vec2 vWeave;".replace(
    "attribute vec2 uv; ",
    "",
  ),
  SNOW,
  `varying vec4 vDye; varying vec4 vTone; varying vec2 vWeave; uniform float uBeat; uniform sampler2D uInk; vec3 shine = vec3(0.0); float glossy = 0.6; ${PHASES}${GLYPHS}`,
  {
    color_fragment: `
float code = floor(vDye.a * 255.0 / 16.0 + 0.02); vec3 own = pow(vDye.rgb, vec3(2.2)); bool bare1 = vTone.a < -0.5; if (bare1 && code == 5.0) discard;
if (code == 1.0 || code == 2.0 || code == 12.0) { float fine = 1.0 - smoothstep(0.004, 0.02, fwidth(vWeave.y)), grain = noise2(vec2(vWeave.x * 3.0, vWeave.y * 110.0)) * 0.55 + noise2(vec2(vWeave.x * 1.1 + 5.0, vWeave.y * 26.0)) * 0.45; if (code == 2.0) own *= vTone.rgb; else own = mix(own * (code == 1.0 ? vTone.rgb : vec3(1.0)), vec3(dot(own, vec3(0.3, 0.5, 0.2))) * vec3(1.04, 1.0, 0.95), max(vTone.a, 0.0) * 0.65); own *= mix(1.0, code == 2.0 ? 0.92 + 0.14 * grain : 0.66 + 0.62 * grain, fine); glossy = code == 2.0 ? 0.5 : 0.78; }
else if (code == 3.0) { own *= vTone.rgb; glossy = 0.95; }
else if (code == 4.0) glossy = 0.85;
else if (code == 14.0) shine = own * vec3(0.62, 0.54, 0.42) * uNight;
else if (code == 13.0) { own = vec3(0.80, 0.85, 0.92) * own.g * 1.16; glossy = 0.82; }
else if (code == 5.0) glossy = 0.08;
else if (code == 6.0) { if (bare1) { own *= 0.07; glossy = 0.9; } else shine = own * vec3(2.6, 1.75, 0.95) * uNight; }
else if (code == 0.0 && bare1 && dot(own, vec3(0.333)) > 0.55) { own = vec3(0.035); glossy = 0.9; }
else if (code > 6.5 && code < 9.5) { float lit = abs(lampAt(vTone.xy) - (code - 7.0)) < 0.5 ? 1.0 : 0.0; vec3 hue = code < 7.5 ? ${RED} : code < 8.5 ? ${AMBER} : ${GREEN}; own = hue * mix(0.05, 0.3, lit); shine = hue * lit * (0.62 + 1.2 * uNight); glossy = 0.25; }
else if (code == 10.0) { float now = signAt(vTone.xy), left = leftAt(vTone.xy), soft = fwidth(vWeave.x) + 0.0015; vec2 at = vec2(vWeave.x, -vWeave.y); float man = now > 1.5 ? 1.0 - smoothstep(0.0, soft, manAt((at - vec2(-0.088, 0.0)) * 0.80)) : 0.0, hand = now < 1.5 ? (1.0 - smoothstep(0.0, soft, handAt((at - vec2(-0.088, -0.012)) * 0.80))) * (now > 0.5 ? step(fract(uBeat), 0.5) : 1.0) : 0.0, count = now > 0.5 && now < 1.5 ? 1.0 - smoothstep(0.0, soft, digitAt(at - vec2(0.098, 0.0), mod(left, 10.0))) : 0.0; own = vec3(0.012); shine = (${MAN} * man + ${HAND} * max(hand, count)) * (1.15 + 0.7 * uNight); glossy = 0.3; }
else if (code == 15.0) { float now = signAt(vTone.xy), soft = fwidth(vWeave.x) * 1.4 + 0.0015; vec2 at = vec2(vWeave.x, -vWeave.y); float stand = now < 0.5 ? 1.0 - smoothstep(0.0, soft, standAt((at - vec2(0.0, 0.15)) * 1.35) / 1.35) : 0.0, man = now > 0.5 ? (1.0 - smoothstep(0.0, soft, manAt((at - vec2(0.0, 0.0)) * 1.35) / 1.35)) * (now < 1.5 ? step(fract(uBeat), 0.5) : 1.0) : 0.0, count = now > 0.5 && now < 1.5 ? 1.0 - smoothstep(0.0, soft, digitAt((at - vec2(0.0, -0.16)) * 1.15, mod(leftAt(vTone.xy), 10.0)) / 1.15) : 0.0; own = vec3(0.012); shine = (${RED} * stand + ${GREEN} * man + ${HAND} * count) * (1.15 + 0.7 * uNight); glossy = 0.3; }
else if (code == 11.0) { float slot = floor(vTone.x + 0.5), across = ${GRID.x.toFixed(1)}; vec2 at = vec2((mod(slot, across) + clamp(vWeave.x, 0.004, 0.996)) / across, (floor(slot / across) + clamp(1.0 - vWeave.y, 0.02, 0.98)) * ${GRID.y.toFixed(8)}), dx = dFdx(vWeave) * vec2(1.0 / across, -${GRID.y.toFixed(8)}), dy = dFdy(vWeave) * vec2(1.0 / across, -${GRID.y.toFixed(8)}); if (slot > -0.5) own = mix(own, dot(own, vec3(0.2126, 0.7152, 0.0722)) > ${LETTERS.from} ? ${glsl(LETTERS.dark)} : ${glsl(LETTERS.pale)}, textureGrad(uInk, at, dx, dy).r); shine = own * vec3(0.42, 0.38, 0.30) * uNight; glossy = 0.45; }
diffuseColor.rgb = own;`,
    roughnessmap_fragment: "roughnessFactor = glossy;",
    emissivemap_fragment:
      "totalEmissiveRadiance += shine; if ((code > 5.5 && code < 11.5) || code == 13.0 || code == 15.0) ploughed = 1.0;",
  },
  { ...clocks, uInk: page },
);
const beat = uniform(0).onRenderUpdate(() => clocks.uBeat.value),
  turns = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.fromArray(clocks.uTurns.value)),
  hurry = uniform(0).onRenderUpdate(() => clocks.uHurry.value);
const glowing = () => {
  const who = attribute<"vec4">("tone", "vec4"),
    seat = attribute<"vec3">("seat", "vec3"),
    right = attribute<"vec3">("right", "vec3"),
    ahead = attribute<"vec3">("ahead", "vec3"),
    round = turns.x.add(turns.y).add(turns.z.mul(2)),
    on = mod(beat.add(who.x).sub(who.y.mul(turns.x.add(turns.z))), round),
    end = mix(turns.x, turns.y, step(0.5, who.y)),
    open = step(on, end),
    lampAt = open.mul(2).max(step(on, end.add(turns.w))),
    signAt = open.add(step(on, end.sub(hurry))),
    walk = step(0.5, who.z),
    place = seat
      .add(right.mul(walk.mul(-0.09)))
      .add(vec3(0, walk.oneMinus().mul(lampAt.sub(1)).mul(-0.345), 0))
      .add(ahead.mul(mix(float(0.2), float(0.12), walk))),
    eye = cameraPosition.sub(place),
    far = eye.length(),
    face = smoothstep(0.05, 0.45, dot(eye.div(far), normalize(ahead))),
    lamp = mix(mix(vec3(...RGB.red), vec3(...RGB.amber), step(0.5, lampAt)), vec3(...RGB.green), step(1.5, lampAt)),
    blink = step(beat.fract(), 0.5),
    hand = vec3(...RGB.hand),
    sign = mix(mix(hand, hand.mul(blink), step(0.5, signAt)), vec3(...RGB.man), step(1.5, signAt)).mul(0.45),
    lit = smoothstep(8, 45, far).mul(0.6).add(0.4).mul(now.night).mul(0.55);
  return billboard("signal-glow", {
    place,
    size: far
      .mul(0.011)
      .add(now.night.mul(0.9))
      .add(0.55)
      .mul(mix(float(1), float(0.45), walk)),
    tint: mix(lamp, sign, walk),
    shows: face.mul(smoothstep(25, 90, far).mul(0.1).add(0.03).add(lit)),
  });
};
export const flare = glowing();
export const pool = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  polygonOffset: true,
  polygonOffsetFactor: -6,
  polygonOffsetUnits: -12,
  uniforms: { uNight: uni.uNight },
  vertexShader:
    "attribute vec4 tone; varying vec2 p; varying vec4 hue; void main() { p = position.xz * 2.0; hue = tone; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
  fragmentShader:
    "uniform float uNight; varying vec2 p; varying vec4 hue; void main() { float r = 1.0 - min(1.0, length(p)); gl_FragColor = vec4(hue.rgb * hue.a * r * r * 0.46 * uNight, 1.0); }",
});
