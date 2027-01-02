import { atan, float, mix, positionGeometry, smoothstep, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import { clear, type Effect, number } from "./effect-inputs.ts";

export const burst: Effect = (told) => {
  const age = number(told, "age"),
    night = number(told, "uNight"),
    p = positionGeometry.xy,
    r = p.length(),
    a = atan(p.y, p.x),
    band = mix(float(0.34), float(0.16), age),
    edge = a.mul(9).add(age.mul(3)).sin().mul(0.05).add(0.82),
    lump = a
      .mul(5)
      .add(1.3)
      .sin()
      .mul(0.22)
      .add(a.mul(11).add(4).sin().mul(0.16))
      .add(a.mul(23).sin().mul(0.12))
      .add(0.5),
    ring = smoothstep(edge.sub(band), edge, r).mul(smoothstep(edge, edge.add(0.13), r).oneMinus()),
    m = clear({ side: THREE.DoubleSide, forceSinglePass: true });
  m.colorNode = vec3(0.97, 0.985, 1).mul(mix(float(1), float(0.4), night));
  m.opacityNode = ring
    .mul(lump)
    .mul(smoothstep(0, 0.08, age))
    .mul(age.oneMinus().max(0).pow(1.3))
    .mul(0.95);
  return m;
};
