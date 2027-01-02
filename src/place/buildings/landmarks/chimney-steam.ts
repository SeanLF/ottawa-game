import * as THREE from "three";
import { attribute, cameraPosition, distance, float, hash, instanceIndex, mix, smoothstep, vec3 } from "three/tsl";
import { billboard, each, pieces } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { EACH, vented } from "./chimney-vents.ts";

const REACH = 2600;
export const vapour = (vents: readonly (readonly number[])[]): THREE.Mesh => {
  const { at, soot } = vented(vents),
    spot = attribute<"vec4">("spot", "vec4"),
    dark = attribute<"float">("soot", "float"),
    a = hash(instanceIndex),
    b = hash(instanceIndex.add(1009)),
    c = hash(instanceIndex.add(2003)),
    t = now.time
      .mul(0.045)
      .add(float(instanceIndex.mod(EACH)).div(EACH))
      .add(a.mul(0.03))
      .fract(),
    cold = now.snow.clamp(0, 1),
    far = spot.w.mul(mix(17, 26, cold)),
    drift = vec3(t.mul(t).mul(1.3), t.mul(-2.2).exp().oneMinus(), t.mul(t).mul(-0.45)).mul(far),
    place = spot.xyz.add(drift).add(vec3(b, c, a).sub(0.5).mul(spot.w).mul(t.mul(7).add(1))),
    away = distance(cameraPosition, place);
  const mesh = new THREE.Mesh(pieces(vents.length * EACH, { spot: each(at, 4), soot: each(soot, 1) }));
  Object.assign(
    mesh,
    billboard("vapour", {
      place,
      size: spot.w.mul(t.pow(0.75).mul(11).add(2)).mul(b.mul(0.4).add(0.8)),
      turn: a.mul(Math.PI * 2).add(b.sub(0.5).mul(1.6).mul(t)),
      tint: mix(vec3(1), mix(vec3(0.15, 0.13, 0.12), vec3(0.5, 0.47, 0.44), t.mul(0.8)), dark),
      shows: smoothstep(0, 0.07, t)
        .mul(t.oneMinus().pow(1.4))
        .mul(mix(0.42, 0.74, cold))
        .mul(smoothstep(REACH * 0.7, REACH, away).oneMinus())
        .mul(smoothstep(1, 9, away)),
    }),
    { visible: false, name: "vapour" },
  );
  return mesh;
};
