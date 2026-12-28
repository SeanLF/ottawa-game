import type { Node } from "three/webgpu";
import { float, min, mix, smoothstep, step, vec2, vec3 } from "three/tsl";

export type F = Node<"float">;
export type V2 = Node<"vec2">;
export type V3 = Node<"vec3">;
export const h1 = (n: F): F => n.mul(91.345).sin().mul(47453.5453).fract();
export const h2 = (p: V2): F => p.x.mul(127.1).add(p.y.mul(311.7)).sin().mul(43758.5453).fract();
export const n2 = (p: V2): F => {
  const i = p.floor(),
    f = p.fract(),
    u = f.mul(f).mul(f.mul(-2).add(3));
  return mix(mix(h2(i), h2(i.add(vec2(1, 0))), u.x), mix(h2(i.add(vec2(0, 1))), h2(i.add(vec2(1, 1))), u.x), u.y);
};
export const fbm = (p: V2): F =>
  n2(p)
    .mul(0.5)
    .add(n2(p.mul(2.03).add(7.1)).mul(0.25))
    .add(n2(p.mul(4.1).add(3.7)).mul(0.125));
export const spin = (q: V2, a: F): V2 =>
  vec2(q.x.mul(a.cos()).add(q.y.mul(a.sin())), q.y.mul(a.cos()).sub(q.x.mul(a.sin())));
export const tower = (p: V2): F => smoothstep(6.4, 5.8, p.x.abs()).mul(step(20, p.y));
export const stars = (p: V2, t: F): V3 => {
  const c = p.div(1.6).floor(),
    q = p
      .div(1.6)
      .fract()
      .sub(0.5)
      .sub(
        vec2(h2(c), h2(c.add(9)))
          .sub(0.5)
          .mul(0.7),
      );
  return vec3(0.8, 0.9, 1)
    .mul(step(0.72, h2(c.add(3))))
    .mul(
      t
        .mul(h2(c.add(5)).mul(3).add(1))
        .add(h2(c).mul(40))
        .sin()
        .mul(0.45)
        .add(0.55),
    )
    .mul(smoothstep(0.16, 0.02, q.length()));
};
export const LEAF = [
  [0, -0.5],
  [0.015, -0.21],
  [0.29, -0.25],
  [0.25, -0.14],
  [0.46, 0.04],
  [0.4, 0.07],
  [0.45, 0.24],
  [0.29, 0.2],
  [0.26, 0.27],
  [0.13, 0.12],
  [0.19, 0.4],
  [0.1, 0.35],
  [0, 0.5],
] as const;
export const leaf = (p: V2): F => {
  const q = vec2(p.x.abs(), p.y);
  let d: F = float(9),
    inside: F = float(0);
  for (let k = 0; k < 12; k += 1) {
    const a = vec2(...LEAF[k]),
      b = vec2(...LEAF[k + 1]),
      e = b.sub(a),
      w = q.sub(a),
      g = w.sub(e.mul(w.dot(e).div(e.dot(e)).clamp(0, 1)));
    d = min(d, g.dot(g));
  }
  for (let k = 0; k < 13; k += 1) {
    const a = vec2(...LEAF[k]),
      b = vec2(...LEAF[(k + 1) % 13]),
      one = a.y.greaterThan(q.y),
      two = b.y.greaterThan(q.y),
      crossY = one.and(two.not()).or(one.not().and(two)),
      edge = b.x.sub(a.x).mul(q.y.sub(a.y)).div(b.y.sub(a.y)).add(a.x),
      hit = crossY.and(q.x.lessThan(edge));
    inside = hit.select(float(1).sub(inside), inside);
  }
  const val = inside.greaterThan(0.5).select(d.sqrt().negate(), d.sqrt());
  return min(q.x, q.y.abs()).greaterThan(0.7).select(float(0.3), val);
};
export const gothic = (q: V2, w: F, h: F): F => {
  const r = vec2(q.x.abs(), q.y),
    lower = vec2(r.x.sub(w), r.y.min(0)).length(),
    upper = r.sub(vec2(w.negate(), h)).length().sub(w.mul(2)).abs();
  return r.y.lessThan(h).select(lower, upper);
};
export interface Arch {
  foot: number;
  every: number;
  w: number;
  h: number;
  late: number | F;
}
export const row = (p: V2, t: F, { foot, every, w, h, late }: Arch): F => {
  const k = p.x.div(every).add(0.5).floor(),
    q = vec2(p.x.sub(k.mul(every)), p.y.sub(foot)),
    at = k.mul(every).abs().mul(0.05).add(late),
    up = smoothstep(at, at.add(2.5), t).mul(h + 2 * w),
    d = gothic(q, float(w), float(h)),
    out = q.y.lessThan(-0.6).or(q.y.greaterThan(h + 2.2 * w));
  return out.select(
    float(0),
    step(q.y, up)
      .mul(d.mul(-6.5).exp().add(d.mul(-1.2).exp().mul(0.05)))
      .add(
        q.y
          .sub(up)
          .abs()
          .mul(-3)
          .exp()
          .mul(d.mul(-2).exp())
          .mul(step(at, t))
          .mul(step(t, at.add(2.6)))
          .mul(2.5),
      ),
  );
};
