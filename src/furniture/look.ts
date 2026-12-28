import { identified } from "../contracts/material-looks.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, cameraPosition, dot, float, mix, mod, normalize, smoothstep, step, uniform, vec3 } from "three/tsl";
import { billboard } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";
import { patch } from "../core/core";
import { GRID, LETTERS, page } from "./ink";
import { clocks, PHASES } from "./phases";

const glsl = (c: readonly number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(", ")})`;
const RGB = {
  red: [1, 0.012, 0.01],
  amber: [1, 0.42, 0.015],
  green: [0.02, 0.95, 0.42],
  hand: [1, 0.3, 0.03],
  man: [0.92, 0.96, 1],
} as const;
export const RED = glsl(RGB.red),
  AMBER = glsl(RGB.amber),
  GREEN = glsl(RGB.green);
const SNOW = `vDye = dye; vTone = tone; vWeave = uv;
if (dye.a * 15.9375 > 12.99 && dye.a * 15.9375 < 13.99) { vec2 on = vec2(instanceMatrix[3].x, -instanceMatrix[3].z); float mine = snowH(floor(on * 7.0) + 0.5), lies = smoothstep(0.1, 0.7, uSeason.x) * (mine < 0.18 ? 0.25 : 0.55 + 0.45 * mine) * (1.0 - 0.35 * dreamAt(on)); if (lies < 0.01) transformed = vec3(0.0, -900.0, 0.0); else transformed.y += uv.y * lies; }`;
export const material = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }),
  identified("furniture"),
  "attribute vec4 dye; attribute vec4 tone; attribute vec2 uv; varying vec4 vDye; varying vec4 vTone; varying vec2 vWeave;".replace(
    "attribute vec2 uv; ",
    "",
  ),
  SNOW,
  `varying vec4 vDye; varying vec4 vTone; varying vec2 vWeave; uniform float uBeat; uniform sampler2D uInk; vec3 shine = vec3(0.0); float glossy = 0.6; ${PHASES}`,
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
type Whole = Node<"vec4">;
export const LENSES = [RGB.red, RGB.amber, RGB.green] as const;
const beatOf = (who: Whole) => {
  const round = turns.x.add(turns.y).add(turns.z.mul(2)),
    on = mod(beat.add(who.x).sub(who.y.mul(turns.x.add(turns.z))), round),
    end = mix(turns.x, turns.y, step(0.5, who.y)),
    open = step(on, end);
  return { on, end, open, lampAt: open.mul(2).max(step(on, end.add(turns.w))) };
};
export const HAND = RGB.hand,
  WALK = RGB.man;
export const lampOf = (who: Whole) => beatOf(who).lampAt;
export const phaseOf = (who: Whole) => {
  const { on, end, open } = beatOf(who);
  return { signAt: open.add(step(on, end.sub(hurry))), left: end.sub(on).ceil(), blink: step(beat.fract(), 0.5) };
};
const glowing = () => {
  const who = attribute<"vec4">("tone", "vec4"),
    seat = attribute<"vec3">("seat", "vec3"),
    right = attribute<"vec3">("right", "vec3"),
    ahead = attribute<"vec3">("ahead", "vec3"),
    { on, end, open, lampAt } = beatOf(who),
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
      .add(now.night.mul(0.35))
      .add(0.4)
      .mul(mix(float(1), float(0.45), walk)),
    tint: mix(lamp, sign, walk),
    shows: face.mul(smoothstep(25, 90, far).mul(0.1).add(0.03).add(lit)),
  });
};
export const flare = glowing();
