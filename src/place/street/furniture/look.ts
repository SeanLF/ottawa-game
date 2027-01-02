import * as THREE from "three";
import { attribute, cameraPosition, dot, float, mix, mod, normalize, smoothstep, step, uniform, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { billboard } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { page } from "./lettering.ts";
import { signTexture } from "./signs/index.ts";
import { clocks } from "./traffic-light-phases.ts";

const RGB = {
  red: [1, 0.012, 0.01],
  amber: [1, 0.42, 0.015],
  green: [0.02, 0.95, 0.42],
  hand: [1, 0.3, 0.03],
  man: [0.92, 0.96, 1],
} as const;
export const material = named("furniture", new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }));
material.userData.told = {
  ...clocks,
  uInk: page,
  ...(typeof document !== "undefined" && {
    uSigns: {
      get value() {
        return signTexture();
      },
    },
  }),
};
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
