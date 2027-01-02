import { float, fwidth, max, mix, mx_fractal_noise_float, mx_noise_float, smoothstep, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

type F = Node<"float">;
type V2 = Node<"vec2">;
const noise = (at: V2, seed: number): F =>
  mx_noise_float(vec3(at.x, at.y, float(seed)))
    .mul(0.5)
    .add(0.5);
const cloudAt = (at: V2, scale: number, seed: number): F =>
  mx_fractal_noise_float(vec3(at.x.mul(scale), at.y.mul(scale), float(seed)), 3, 2.1, 0.52, 0.5)
    .mul(0.5)
    .add(0.5)
    .clamp(0, 1);
const streak = (at: V2, angle: number, seed: number): F => {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    q = vec2(at.x.mul(c).sub(at.y.mul(s)), at.x.mul(s).add(at.y.mul(c)));
  return smoothstep(0.78, 0.93, noise(vec2(q.x.mul(0.55), q.y.mul(24)), seed)).mul(
    smoothstep(0.35, 0.65, noise(at.mul(0.6), seed + 0.5)),
  );
};
export const iceLook = (at: V2, edge: F) => {
  const cloud = cloudAt(at, 0.35, 0),
    px = max(fwidth(at.x), fwidth(at.y)).add(0.004),
    near = smoothstep(0.02, 0.09, px).oneMinus(),
    cut = max(streak(at, 0.5, 7), streak(at, 1.63, 19)),
    dust = smoothstep(0.52, 0.74, cloudAt(at, 0.8, 13).add(smoothstep(-2.4, -0.3, edge).mul(0.22))),
    colour = mix(
      mix(mix(vec3(0.48, 0.61, 0.7), vec3(0.69, 0.785, 0.84), cloud), vec3(0.86, 0.9, 0.94), cut.mul(near).mul(0.55)),
      vec3(0.8, 0.85, 0.92),
      dust.mul(0.75),
    ),
    rough = mix(float(0.16), float(0.75), max(dust.mul(0.9), cut.mul(near).mul(0.5)));
  return { colour, rough, cloud, cut, near, dust };
};
