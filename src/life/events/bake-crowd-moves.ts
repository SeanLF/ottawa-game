import { Vector3 } from "three";
import { library } from "../../play/games/zombies/motion-capture.ts";
import { onto } from "../../play/games/zombies/pose-retargeting.ts";
import frame from "../people/bake-bikes.json" with { type: "json" };
import { bake } from "../people/bakes.ts";
import { type Body, rig } from "../people/pose.ts";
import { facing, type Triple } from "../people/stance.ts";
import { MOVES } from "./crowd-move-list.ts";

interface Limb {
  at: Vector3;
  fingers: Vector3;
  palm: Vector3;
  elbow: Vector3;
}
interface PoseSpec {
  hips?: number[];
  turn?: Triple;
  chest: Triple;
  head: Triple;
  l?: Limb;
  r?: Limb;
}
const [folk, from, out] = process.argv.slice(2),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  wave = (u: number, k = 1) => Math.sin(u * Math.PI * 2 * k),
  EVERY = 2;
const HUNG = (sign: number): Limb => ({
  at: v(sign * 0.12, -0.53, 0.04),
  fingers: v(0, -1, 0.12),
  palm: v(-sign, 0, 0),
  elbow: v(sign * 0.5, -0.6, -0.6),
});
const STANCES: Record<string, (u: number) => PoseSpec> = {
  "looks-up": (u) => ({ head: [7 * wave(u), -30 + 2 * wave(u, 2), 0], chest: [3 * wave(u), -5, 0] }),
  waves: (u) => {
    const a = 0.42 * wave(u);
    return {
      hips: [0.012 * wave(u), 0.004 * wave(u, 2)],
      head: [3 * wave(u), -4, 0],
      chest: [2 * wave(u), 1, -1.5 * wave(u)],
      r: {
        at: v(-0.17 - 0.21 * Math.sin(a), 0.33 - 0.05 * Math.abs(Math.sin(a)), 0.16),
        fingers: v(-0.55, 0.2 + 0.2 * Math.sin(a), 0.8),
        palm: v(0.8, 0, 0.55),
        elbow: v(-1, -0.7, 0),
      },
    };
  },
  sways: (u) => {
    const down = -0.022 + 0.016 * wave(u, 2),
      side = wave(u);
    return {
      hips: [0.05 * side, down],
      turn: [7 * side, 0, -3 * side],
      head: [-5 * side, 5 + 4 * wave(u, 2), 3 * side],
      chest: [-9 * side, 4, 4 * side],
      ...Object.fromEntries(
        (
          [
            ["l", 1],
            ["r", -1],
          ] as const
        ).map(([s, sign]) => [
          s,
          {
            at: v(
              sign * (0.14 + 0.03 * side * sign),
              -0.24 + 0.05 * wave(u + (sign > 0 ? 0 : 0.5)),
              0.27 + 0.04 * wave(u + (sign > 0 ? 0.25 : 0.75)),
            ),
            fingers: v(-sign * 0.45, 0.25, 0.86),
            palm: v(-sign * 0.75, -0.5, 0),
            elbow: v(sign * 0.55, -0.8, -0.35),
          },
        ]),
      ),
    };
  },
};
const stood = (body: Body) => {
  const { of, rest, arm, foot, start, grip } = rig(body),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    tall = rest("pelvis").y;
  return ({ hips: [aside = 0, down = 0] = [], turn = [0, 0, 0], chest, head, ...hands }: PoseSpec) => {
    const now = start(),
      low = facing(turn),
      top = facing(chest);
    now.trunk(v(aside, tall - 0.012 + down, 0), low, (share) => low.clone().slerp(top, share));
    now.head(facing(head));
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ] as const) {
      const { at, fingers, palm, elbow } = hands[s] ?? HUNG(sign),
        f = fingers.clone().normalize(),
        flat = palm.clone().addScaledVector(f, -palm.dot(f)).normalize(),
        { hold } = grip(s, sign, v(0, 0, 0), f, sign > 0 ? flat.clone().cross(f) : f.clone().cross(flat)),
        { turn: sole1, sole } = foot(s, 0);
      now.hand(
        s,
        sign,
        hold,
        now.at[of(`upperarm_${s}`)].clone().add(
          at
            .clone()
            .multiplyScalar(size)
            .clampLength(reach * 0.3, reach * 0.985),
        ),
        elbow,
      );
      now.step(s, v(sign * 0.1 * size, frame.sole, sign * 0.03).sub(sole), sole1, v(sign * 0.12, 0.25, 1));
    }
    return now.pose;
  };
};
const read = library(from),
  takes = Object.fromEntries(
    await Promise.all(
      Object.entries(MOVES)
        .filter(([, m]) => "take" in m && m.take)
        .map(async ([act, m]) => {
          const own = await read("take" in m ? m.take : ""),
            list = Array.from({ length: m.frames }, (_, k) => own.at(k * EVERY));
          return [
            act,
            { own, list, stands: list[0].foot_l.p.clone().add(list[0].foot_r.p).multiplyScalar(0.5).setY(0) },
          ];
        }),
    ),
  );
bake(
  "feasts-1",
  Object.fromEntries(Object.entries(MOVES).map(([act, { frames, fps }]) => [act, { frames, fps, speed: 0 }])) as Record<
    keyof typeof MOVES,
    (typeof MOVES)[keyof typeof MOVES] & { speed: number }
  >,
  (body) => {
    const pose = stood(body),
      put = onto(body);
    return {
      pose: (act, k) =>
        takes[act]
          ? put(takes[act].list[k], takes[act].own, takes[act].stands)
          : pose(STANCES[act](k / MOVES[act].frames)),
    };
  },
  folk,
  out,
);
