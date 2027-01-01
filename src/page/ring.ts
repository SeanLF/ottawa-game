import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  abs,
  clamp,
  color,
  float,
  fwidth,
  length,
  max,
  min,
  mix,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { uncovered } from "../draw/blocks/signs.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
const GHOST = 0.3;
export const pointer = () => ({ frame: uniform(0), pulse: uniform(1), fade: uniform(0) });
const stroke = (d: F, wide: number): F => {
    const soft = fwidth(d).mul(0.8).add(0.001);
    return smoothstep(float(wide).sub(soft), float(wide).add(soft), abs(d)).oneMinus() as unknown as F;
  },
  glow = (d: F, wide: number): F => smoothstep(0, wide, abs(d)).oneMinus() as unknown as F,
  within = (r: F, from: number, to: number | F): F => smoothstep(from, to, r).oneMinus() as unknown as F,
  most = (...all: F[]): F => all.reduce((a, b) => max(a, b) as unknown as F),
  toLine = (q: V2, a: readonly [number, number], b: readonly [number, number]): F => {
    const e = vec2(b[0] - a[0], b[1] - a[1]),
      w = q.sub(vec2(...a));
    return length(w.sub(e.mul(clamp(w.dot(e).div(e.dot(e)), 0, 1)))) as unknown as F;
  };
interface Drawn {
  light: F;
  dark: F;
}
const onGround = (p: V2, r: F): Drawn => {
  const tip = toLine(vec2(abs(p.x), p.y) as unknown as V2, [0, 0.27], [0.3, -0.05]),
    rim = r.sub(0.8) as unknown as F;
  return {
    light: most(stroke(rim, 0.045), stroke(tip, 0.07), within(r, 0.78, 0.8).mul(0.2) as unknown as F),
    dark: most(glow(rim, 0.17), glow(tip, 0.17)).mul(0.34) as unknown as F,
  };
};
const onWall = (p: V2, r: F): Drawn => {
  const b = abs(p).sub(vec2(0.66, 0.43)),
    edge = length(max(b, 0))
      .add(min(max(b.x, b.y), 0))
      .sub(0.12) as unknown as F,
    corner = smoothstep(0.4, 0.46, abs(p.x)).mul(smoothstep(0.2, 0.26, abs(p.y)));
  return {
    light: most(
      stroke(edge, 0.032).mul(corner) as unknown as F,
      stroke(r, 0.05),
      within(edge, -0.01, 0).mul(0.12) as unknown as F,
    ),
    dark: most(glow(edge, 0.14).mul(corner) as unknown as F, glow(r, 0.12)).mul(0.34) as unknown as F,
  };
};
const marked = (r: F, wave: F): { tone: F; rim: F; dark: F } => {
  const soft = fwidth(r);
  return {
    tone: most(stroke(r.sub(0.8) as unknown as F, 0.055), within(r, 0.2, soft.add(0.2) as unknown as F)),
    rim: most(stroke(r.sub(0.8) as unknown as F, 0.11), within(r, 0.27, soft.add(0.27) as unknown as F), wave),
    dark: most(glow(r.sub(0.8) as unknown as F, 0.22), within(r, 0.27, 0.42)).mul(0.3) as unknown as F,
  };
};
export const ringSkin = (
  { frame, pulse, fade }: ReturnType<typeof pointer>,
  { wide, marks }: { wide: number; marks: boolean },
): THREE.MeshBasicNodeMaterial => {
  const m = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      fog: false,
    }),
    p = uv().mul(2).sub(1).mul(wide) as unknown as V2,
    r = length(p) as unknown as F,
    wave = stroke(r.sub(0.35).sub(pulse.mul(0.9)) as unknown as F, 0.03).mul(pulse.oneMinus()) as unknown as F,
    shown = (all: F): F => {
      const ghost = all.mul(fade).mul(GHOST),
        whole = ghost.oneMinus().mul(all.mul(fade).oneMinus()).oneMinus();
      return mix(ghost, whole, uncovered()) as unknown as F;
    };
  m.name = "pointer ring";
  if (marks) {
    const { tone, rim, dark } = marked(r, wave),
      all = max(rim, dark);
    m.colorNode = mix(vec3(rim.div(max(all, 0.001))), color(0xff9500), tone);
    m.opacityNode = shown(max(all, tone) as unknown as F);
    return m;
  }
  const ground = onGround(p, r),
    wall = onWall(p, r),
    light = max(mix(ground.light, wall.light, frame), wave),
    all = light.add(mix(ground.dark, wall.dark, frame).mul(light.oneMinus()));
  m.colorNode = vec3(light.div(max(all, 0.001)));
  m.opacityNode = shown(all as unknown as F);
  return m;
};
