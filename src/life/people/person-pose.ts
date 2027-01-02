import { attribute, float, If, int, ivec2, mix, smoothstep, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { Bones } from "../../base/drawing/shader-nodes/bone-texture-skinning.ts";
import aboard from "./aboard.json" with { type: "json" };
import { MOST } from "./gaze.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

const bone = (bones: Bones, joint: F, row: F) => {
  const at = ivec2(int(joint.add(0.5)).mul(3), int(row.add(0.5)));
  return [bones(ivec2(at)), bones(ivec2(at.add(ivec2(1, 0)))), bones(ivec2(at.add(ivec2(2, 0))))] as const;
};

type Rows = ReturnType<typeof bone>;
const apply = (b: Rows, p: V4): V3 => vec3(b[0].dot(p), b[1].dot(p), b[2].dot(p));

const turn = (p: V3, angle: F): V3 =>
  vec3(p.x.mul(angle.cos()).add(p.z.mul(angle.sin())), p.y, p.z.mul(angle.cos()).sub(p.x.mul(angle.sin())));

const posed = (bones: Bones, row: F, neck?: V3, glance: F = float(0)) => {
  const joints = attribute<"vec4">("joints", "vec4"),
    shares = attribute<"vec4">("shares", "vec4"),
    pivot = neck ? apply(bone(bones, float(8), row), vec4(neck, 1)).toVar() : vec3(0),
    place = (joint: F) => {
      const taken = bone(bones, joint, row);
      const share = joint
        .lessThan(5.5)
        .select(
          float(0),
          joint
            .lessThan(6.5)
            .select(
              float(0.3),
              joint
                .lessThan(7.5)
                .select(float(0.6), joint.lessThan(8.5).or(joint.greaterThan(22.5)).select(float(1), float(0))),
            ),
        );
      const twist = glance.mul(share);
      return (p: V4) => {
        const here = apply(taken, p);
        if (!neck) return here;
        const about = pivot.mul(p.w);
        return turn(here.sub(about), twist).add(about);
      };
    },
    a = place(joints.x),
    b = place(joints.y),
    c = place(joints.z);
  return (p: V4): V3 => a(p).mul(shares.x).add(b(p).mul(shares.y), c(p).mul(shares.z));
};

const rowsAt = (first: F, count: F, frame: F) => {
  const low = frame.floor();
  return { a: first.add(low.mod(count)), b: first.add(low.add(1).mod(count)), t: frame.sub(low) };
};

export const motion = (bones: Bones, { x: first, y: count, z: frame }: V3, twist?: { neck: V3; glance: F }) => {
  const { a, b, t } = rowsAt(first, count, frame),
    from = posed(bones, a, twist?.neck, twist?.glance),
    to = posed(bones, b, twist?.neck, twist?.glance);
  return (p: V4): V3 => mix(from(p), to(p), t);
};

export const crowdPose = ({
  bones,
  beat,
  prior,
  frame,
  neck,
  wear,
  p,
  n,
  garb,
  puff,
  beast,
}: {
  bones: Bones;
  beat: V4;
  prior: V4;
  frame: F;
  neck: V3;
  wear: V4;
  p: V3;
  n: V3;
  garb: F;
  puff: F;
  beast: boolean;
}) => {
  const gaze = wear.w
      .fract()
      .sub(0.5)
      .mul(MOST / 0.45),
    glance = gaze.abs().lessThan(0.01).select(float(0), gaze),
    live = motion(bones, vec3(beat.xy, frame), { neck, glance }),
    old = motion(bones, vec3(prior.x, prior.y.max(1), prior.z), { neck, glance }),
    before = prior.w.greaterThanEqual(0.004),
    at = live(vec4(p, 1)).toVar(),
    up = live(vec4(n, 0)).toVar();
  If(before, () => {
    at.assign(mix(at, old(vec4(p, 1)), prior.w));
    up.assign(mix(up, old(vec4(n, 0)), prior.w));
  });
  if (!beast)
    If(puff.greaterThanEqual(0.004).and(garb.greaterThanEqual(3.5)).and(garb.lessThanEqual(4.5)), () => {
      const { a, b, t } = rowsAt(beat.x, beat.y, frame),
        priorRow = rowsAt(prior.x, prior.y.max(1), prior.z).a,
        limb = (joint: number, value: V4) => {
          const k = float(joint),
            now = mix(apply(bone(bones, k, a), value), apply(bone(bones, k, b), value), t);
          return mix(now, apply(bone(bones, k, priorRow), value), before.select(prior.w, float(0)));
        },
        vertical = vec4(0, 1, 0, 0),
        side = smoothstep(-0.1, 0.1, p.x),
        lap = smoothstep(0.3, 0.7, limb(20, vertical).y.oneMinus().min(limb(17, vertical).y.oneMinus())).mul(
          puff.mul(2.2).min(1),
        ),
        back = smoothstep(0.2, 0.75, puff).mul(smoothstep(-0.02, 0.2, p.z.negate()), lap.oneMinus(), 0.6),
        drape = (kept: V3, v: V4) => {
          const low = mix(limb(18, v), limb(21, v), side),
            high = mix(limb(17, v), limb(20, v), side);
          return kept
            .mul(lap.add(back).oneMinus())
            .add(mix(high, low, puff.greaterThan(0.5).select(float(1), float(0))).mul(lap), low.mul(back));
        },
        short = vec4(p.xy, p.z.mul(lap.mul(0.5).oneMinus()), 1),
        base = live(short).toVar();
      If(before, () => {
        base.assign(mix(base, old(short), prior.w));
      });
      at.assign(drape(base, short));
      up.assign(drape(up, vec4(n, 0)));
    });
  return { at, up };
};

export const seatedPose = (bones: Bones, row: F, { p, n, phase, time }: { p: V3; n: V3; phase: F; time: F }) => {
  const pose = posed(bones, row),
    at = pose(vec4(p, 1)).toVar(),
    sway = vec2(time.mul(1.1), time.mul(1.7))
      .add(phase)
      .sin()
      .mul(vec2(aboard.sway.across, aboard.sway.along), at.y.max(0).pow(2));
  return { at: at.add(vec3(sway.x, 0, sway.y)), up: pose(vec4(n, 0)) };
};
