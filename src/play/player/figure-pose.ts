import { float, If, mix, positionGeometry, smoothstep, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { Bones } from "../../base/drawing/shader-nodes/bone-texture-skinning.ts";
import { motion } from "../../life/people/person-pose.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;

interface Hands {
  fists: V2;
  up: V2;
  point: F;
  thumb: V2;
  front: (i: Node<"int">) => V3;
  tips: (i: Node<"int">) => V3;
}

const spin = (v: V3, axis: V3, angle: F) =>
  v.mul(angle.cos()).add(axis.cross(v).mul(angle.sin()), axis.mul(axis.dot(v), angle.cos().oneMinus()));

export const closed = (p: V3, normal: V3, { fists, up, point, thumb, front, tips }: Hands) => {
  const right = p.x.greaterThan(0),
    k = right.select(float(0), float(3)).toInt(),
    much = right.select(fists.x, fists.y).toVar(),
    lifts = right.select(thumb.x, thumb.y),
    from = p.sub(tips(k)),
    direction = tips(k.add(1)),
    axis = tips(k.add(2)),
    reach = from.dot(direction),
    tipsMove = lifts
      .abs()
      .greaterThan(0.02)
      .and(reach.greaterThan(0))
      .and(reach.lessThan(0.1))
      .and(from.sub(direction.mul(reach)).length().lessThan(0.03)),
    rest = p.toVar(),
    n = normal.toVar();
  If(tipsMove, () => {
    const angle = lifts.mul(smoothstep(0, 0.015, reach));
    n.assign(spin(n, axis, angle));
    rest.assign(tips(k).add(spin(from, axis, angle)));
  }).ElseIf(much.greaterThanEqual(0.02), () => {
    const at = front(k),
      f = front(k.add(1)),
      h = front(k.add(2)),
      delta = p.sub(at),
      far = delta.dot(f),
      rise = delta.dot(h),
      outer = delta.dot(f.cross(h)).sub(right.select(float(0), point));
    If(outer.abs().lessThan(0.0105), () => {
      much.mulAssign(right.select(up.x, up.y).oneMinus());
    });
    If(
      much
        .greaterThanEqual(0.02)
        .and(far.greaterThan(0))
        .and(rise.lessThanEqual(0.03))
        .and(delta.length().lessThanEqual(0.14)),
      () => {
        const radius = float(0.021).div(much),
          t = far.div(radius),
          cos = t.cos(),
          sin = t.sin(),
          nf = n.dot(f).toVar(),
          nh = n.dot(h).toVar();
        n.addAssign(f.mul(nf.mul(cos).sub(nh.mul(sin), nf)), h.mul(nf.mul(sin).add(nh.mul(cos)).sub(nh)));
        rest.assign(
          at
            .add(delta)
            .sub(f.mul(far), h.mul(rise))
            .add(h.mul(radius), f.mul(sin).sub(h.mul(cos)).mul(radius.sub(rise))),
        );
      },
    );
  });
  return { rest, n };
};

export const tucked = (p: V3, shod: F) => {
  const much = shod.mul(smoothstep(0.235, 0.33, p.y).oneMinus()),
    leg = vec2(p.x.sign().mul(0.117), -0.018),
    foot = mix(p.xz, leg, much.mul(0.62));
  return vec3(foot.x, mix(p.y, p.y.max(0.05), much), foot.y);
};

const gusted = (gust: V2, skull: V3, hair: Node<"bool">) => {
  const p = positionGeometry,
    y = p.y.div(skull.y),
    shirt = smoothstep(0.5, 0.56, y).mul(
      smoothstep(0.76, 0.86, y).oneMinus(),
      smoothstep(0.2, 0.28, p.x.abs()).oneMinus(),
    ),
    legs = smoothstep(0.04, 0.1, y).mul(smoothstep(0.4, 0.5, y).oneMinus()),
    wave = p.y
      .mul(34)
      .sub(gust.y)
      .add(p.x.mul(19))
      .sin()
      .mul(0.6)
      .add(p.y.mul(67).add(p.z.mul(41)).sub(gust.y.mul(1.7)).sin().mul(0.4));
  return wave.mul(
    gust.x,
    shirt
      .mul(0.013)
      .mul(smoothstep(0.52, 0.7, y).negate().add(1.6))
      .add(legs.mul(0.007), hair.select(float(0.008), float(0))),
  );
};

export const playerPose = (
  p: V3,
  n: V3,
  {
    bones,
    one,
    two,
    share,
    tall,
    gust,
    skull,
    hair,
  }: {
    bones: Bones;
    one: V3;
    two: V3;
    share: F;
    tall: V3;
    gust: V2;
    skull: V3;
    hair: Node<"bool">;
  },
) => {
  const a = motion(bones, one),
    b = motion(bones, two),
    at = a(vec4(p, 1)).toVar(),
    up = a(vec4(n, 0)).toVar();
  If(share.greaterThan(0), () => {
    at.assign(mix(at, b(vec4(p, 1)), share));
    up.assign(mix(up, b(vec4(n, 0)), share));
  });
  return { at: at.add(up.mul(gusted(gust, skull, hair))).mul(tall), up };
};
