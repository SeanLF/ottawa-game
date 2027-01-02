import { readFileSync, writeFileSync } from "node:fs";
import { Matrix4, Quaternion, Vector3 } from "three";
import { bodyOf, keptOf } from "../../life/people/body.ts";
import { rig } from "../../life/people/pose.ts";

type Triple = readonly [number, number, number];
type Pair = readonly [number, number];
interface Arm {
  way?: Triple;
  reach?: number;
  fingers: Triple;
  thumb: Triple;
  elbow: Triple;
  spot?: Triple;
  shrug?: number;
}
interface Leg {
  ankle: Triple;
  toes: number;
  knee?: Triple;
  ground?: boolean;
}
interface Side {
  arm: Arm;
  leg: Leg;
}
interface StanceInput {
  hips?: Triple;
  low?: Triple;
  chest: Triple;
  gaze: Triple;
  fists?: Pair;
  l: Side;
  r: Side;
}
interface Taken {
  hips: number[];
  turns: number[];
}
interface Result extends Taken {
  fists: Pair;
  bend: { knee: number; elbow: number };
}

const [folk] = process.argv.slice(2),
  body = bodyOf("Male_Adult_08"),
  { rest, start, grip, foot, arm } = rig(body),
  kept = keptOf(body.names),
  ids = kept.map((n) => body.names.indexOf(n)),
  RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  LEG = 0.795;
const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z),
  about = (x: number, y: number, z: number): Quaternion => {
    const a = v(x, y, z).multiplyScalar(RAD);
    return new Quaternion().setFromAxisAngle(a.clone().normalize(), a.length());
  },
  pitch = (deg: number): Quaternion => about(deg, 0, 0),
  of = (name: string): number => body.names.indexOf(name);
type Now = ReturnType<typeof start>;
const above = (k: number): number => {
    for (let p = body.parents[k]; p >= 0; p = body.parents[p]) if (ids.includes(p)) return ids.indexOf(p);
    return -1;
  },
  parents = ids.map(above);
const stance = ({ hips = [0, 0.895, 0], low = [0, 0, 0], chest, gaze, l, r, fists = [0, 0] }: StanceInput): Result => {
  const now = start(),
    from = about(...low),
    to = about(...chest);
  now.trunk(v(...hips), from, (share) => from.clone().slerp(to, share));
  for (const [s, sign] of SIDES) {
    const { shrug = 0 } = (s === "l" ? l : r).arm,
      k = of(`clavicle_${s}`),
      arm = of(`upperarm_${s}`);
    now.turn[k].premultiply(about(0, 0, sign * shrug));
    now.at[arm].copy(body.rest[arm]).sub(body.rest[k]).applyQuaternion(now.turn[k]).add(now.at[k]);
  }
  now.head(about(...gaze));
  for (const [s, sign] of SIDES) {
    const {
        arm: { way, reach = 0.97, fingers, thumb, elbow, spot },
        leg: { ankle, toes, knee = [0.12, 0.1, 1], ground = false },
      } = s === "l" ? l : r,
      out = (p: readonly number[]): Vector3 => v(p[0] * sign, p[1], p[2]),
      from = now.at[of(`upperarm_${s}`)],
      along = out(fingers).normalize();
    const wrist = spot
        ? grip(s, sign, out(spot), along, out(thumb)).wrist
        : from.clone().addScaledVector(out(way!).normalize(), (arm(s)[0] + arm(s)[1]) * reach),
      most = (arm(s)[0] + arm(s)[1]) * 0.985,
      far = wrist.clone().sub(from);
    now.hand(
      s,
      sign,
      grip(s, sign, wrist, along, out(thumb)).hold,
      far.length() > most ? from.clone().add(far.setLength(most)) : wrist,
      out(elbow),
    );
    const sole = ground ? foot(s, toes).turn : pitch(toes),
      hip = now.at[of("pelvis")]
        .clone()
        .add(rest(`thigh_${s}`).clone().sub(rest("pelvis")).applyQuaternion(from0(now)));
    now.step(s, ground ? out(ankle) : hip.add(out(ankle).multiplyScalar(LEG)), sole, out(knee));
  }
  return { ...taken(now.pose.turn, now.at[of("pelvis")]), fists, bend: now.pose.bend };
};
const from0 = (now: Now): Quaternion => now.turn[of("pelvis")];
const taken = (turn: Quaternion[], hips: Vector3): Taken => ({
  hips: hips.toArray(),
  turns: ids.flatMap((b, k) =>
    (parents[k] < 0 ? turn[b].clone() : turn[ids[parents[k]]].clone().invert().multiply(turn[b])).normalize().toArray(),
  ),
});
const standing = (): Result => {
  const {
      acts: {
        stand: [first],
      },
    } = JSON.parse(readFileSync(`${folk}/me.json`, "utf8")) as { acts: { stand: [number, ...number[]] } },
    raw = readFileSync(`${folk}/me.bones`),
    cells = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2),
    turn = body.rest.map(() => new Quaternion());
  const wide = (h: number): number => {
    const e = (h >> 10) & 31,
      m = h & 1023;
    return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024));
  };
  let hips: Vector3 | null = null;
  ids.forEach((b, k) => {
    const e = Array.from(cells.subarray((first * ids.length + k) * 12, (first * ids.length + k + 1) * 12), wide),
      m = new Matrix4().set(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], 0, 0, 0, 1);
    turn[b].setFromRotationMatrix(m);
    if (b === of("pelvis")) hips = body.rest[b].clone().applyMatrix4(m);
  });
  return { ...taken(turn, hips!), fists: [0, 0], bend: { knee: Math.PI, elbow: Math.PI } };
};
const down: Pick<Arm, "fingers" | "thumb" | "elbow"> = {
    fingers: [0.12, -1, 0.1],
    thumb: [0, 0.1, 1],
    elbow: [0.7, 0, -1],
  },
  up: Pick<Arm, "fingers" | "thumb" | "elbow" | "shrug"> = {
    fingers: [0, 1, 0.05],
    thumb: [-1, 0, 0],
    elbow: [1, 0, 0.35],
    shrug: 26,
  };
const all = {
  stands: standing(),
  hovers: stance({
    low: [-3, 0, 0],
    chest: [-5, 4, 0],
    gaze: [5, 0, 0],
    fists: [0.25, 0.25],
    l: { arm: { ...down, way: [0.42, -0.95, 0.2], reach: 0.93 }, leg: { ankle: [0.02, -0.985, -0.08], toes: 44 } },
    r: {
      arm: { ...down, way: [0.5, -0.95, 0.02], reach: 0.91 },
      leg: { ankle: [0.05, -0.74, 0.02], toes: 38, knee: [0.2, 0.1, 1] },
    },
  }),
  drifts: stance({
    low: [4, 0, 0],
    chest: [2, 0, 0],
    gaze: [-20, 0, 0],
    fists: [0.35, 0.35],
    l: { arm: { ...down, way: [0.42, -0.9, -0.42], reach: 0.95 }, leg: { ankle: [0.03, -0.975, -0.12], toes: 58 } },
    r: { arm: { ...down, way: [0.46, -0.9, -0.34], reach: 0.94 }, leg: { ankle: [0.04, -0.84, -0.3], toes: 56 } },
  }),
  reaches: stance({
    low: [2, 0, -3],
    chest: [-17, -10, -10],
    gaze: [-62, 0, 0],
    fists: [0.8, 1],
    l: {
      arm: { ...down, way: [0.26, -1, -0.3], reach: 0.97, fingers: [0.05, -1, -0.1] },
      leg: { ankle: [0.0, -0.99, -0.13], toes: 66 },
    },
    r: { arm: { ...up, way: [-0.1, 1, 0.2], reach: 0.98 }, leg: { ankle: [0.02, -0.9, -0.24], toes: 64 } },
  }),
  leads: stance({
    low: [2, 0, -3],
    chest: [-17, -10, -10],
    gaze: [-62, 0, 0],
    fists: [0.8, 1],
    l: {
      arm: { ...down, way: [0.26, -1, -0.3], reach: 0.97, fingers: [0.05, -1, -0.1] },
      leg: { ankle: [0.0, -0.99, -0.13], toes: 66 },
    },
    r: {
      arm: { ...up, way: [-0.12, 1, 0.5], reach: 0.94, fingers: [-0.12, 1, -0.1], elbow: [1, 0, 0.6] },
      leg: { ankle: [0.02, -0.9, -0.24], toes: 64 },
    },
  }),
  pierces: stance({
    low: [2, 0, 0],
    chest: [-13, 0, 0],
    gaze: [-58, 0, 0],
    fists: [1, 1],
    l: {
      arm: { ...up, way: [-0.1, 1, 0.5], reach: 0.94, fingers: [-0.12, 1, -0.1], elbow: [1, 0, 0.6] },
      leg: { ankle: [-0.05, -0.992, -0.1], toes: 68 },
    },
    r: {
      arm: { ...up, way: [-0.1, 1, 0.5], reach: 0.94, fingers: [-0.12, 1, -0.1], elbow: [1, 0, 0.6] },
      leg: { ankle: [-0.05, -0.99, -0.12], toes: 68 },
    },
  }),
  spears: stance({
    low: [2, 0, 0],
    chest: [-13, 0, 0],
    gaze: [-52, 0, 0],
    fists: [1, 1],
    l: { arm: { ...up, way: [-0.26, 1, 0.2], reach: 0.985 }, leg: { ankle: [-0.05, -0.992, -0.1], toes: 68 } },
    r: { arm: { ...up, way: [-0.26, 1, 0.2], reach: 0.985 }, leg: { ankle: [-0.05, -0.99, -0.12], toes: 68 } },
  }),
  brakes: stance({
    low: [-4, 0, 0],
    chest: [-20, 0, 0],
    gaze: [8, 0, 0],
    l: {
      arm: {
        way: [1, 0.12, -0.12],
        reach: 0.93,
        fingers: [0.75, 0.7, 0.2],
        thumb: [-0.6, 0.7, 0.1],
        elbow: [0.2, -1, -0.4],
        shrug: 8,
      },
      leg: { ankle: [0.1, -0.95, 0.2], toes: 14, knee: [0.35, 0.2, 1] },
    },
    r: {
      arm: {
        way: [1, 0.05, -0.12],
        reach: 0.93,
        fingers: [0.75, 0.7, 0.2],
        thumb: [-0.6, 0.7, 0.1],
        elbow: [0.2, -1, -0.4],
        shrug: 8,
      },
      leg: { ankle: [0.12, -0.83, 0.33], toes: 8, knee: [0.35, 0.3, 1] },
    },
  }),
  crouches: stance({
    hips: [0, 0.5, -0.2],
    low: [38, 0, 0],
    chest: [58, 0, 0],
    gaze: [12, 0, 0],
    fists: [0.6, 0.6],
    l: {
      arm: {
        way: [0.4, -0.5, -0.85],
        reach: 0.95,
        fingers: [0.2, -0.6, -0.8],
        thumb: [-0.2, -0.7, 0.5],
        elbow: [0.6, 0.6, -0.4],
      },
      leg: { ground: true, ankle: [0.13, 0.13, 0.03], toes: 14, knee: [0.3, 0.2, 1] },
    },
    r: {
      arm: {
        way: [0.4, -0.5, -0.85],
        reach: 0.95,
        fingers: [0.2, -0.6, -0.8],
        thumb: [-0.2, -0.7, 0.5],
        elbow: [0.6, 0.6, -0.4],
      },
      leg: { ground: true, ankle: [0.13, 0.18, -0.16], toes: 34, knee: [0.3, 0.2, 1] },
    },
  }),
  kneels: stance({
    hips: [-0.02, 0.44, -0.08],
    low: [46, 0, 0],
    chest: [86, 0, -14],
    gaze: [34, 0, 0],
    fists: [0, 1],
    l: {
      arm: { spot: [0.17, 0.5, 0.3], fingers: [-0.1, -0.35, 1], thumb: [-1, 0.1, 0], elbow: [0.9, 0.3, -0.2] },
      leg: { ground: true, ankle: [0.16, 0.102, 0.24], toes: 0, knee: [0.2, 0.3, 1] },
    },
    r: {
      arm: { way: [0.16, -1, 0.12], reach: 0.985, fingers: [0, -1, 0.05], thumb: [-1, 0, 0.2], elbow: [1, 0, -0.5] },
      leg: { ground: true, ankle: [0.13, 0.17, -0.4], toes: 58, knee: [0.1, -1, 0.5] },
    },
  }),
  tumbles: stance({
    low: [8, 0, 0],
    chest: [18, 0, 6],
    gaze: [24, 0, 0],
    l: {
      arm: {
        way: [0.55, 0.8, 0.2],
        reach: 0.9,
        fingers: [0.55, 0.8, 0.2],
        thumb: [-0.3, 0.6, 1],
        elbow: [0.2, -1, -0.4],
      },
      leg: { ankle: [0.14, -0.88, -0.35], toes: 50, knee: [0.3, 0.1, 1] },
    },
    r: {
      arm: {
        way: [0.95, 0.1, 0.3],
        reach: 0.9,
        fingers: [0.95, 0.1, 0.3],
        thumb: [-0.3, 0.6, 1],
        elbow: [0.2, -1, -0.4],
      },
      leg: { ankle: [0.14, -0.6, 0.3], toes: 10, knee: [0.3, 0.1, 1] },
    },
  }),
  flails: stance({
    low: [8, 0, 0],
    chest: [18, 0, -6],
    gaze: [24, 0, 0],
    l: {
      arm: {
        way: [0.95, 0.1, 0.3],
        reach: 0.9,
        fingers: [0.95, 0.1, 0.3],
        thumb: [-0.3, 0.6, 1],
        elbow: [0.2, -1, -0.4],
      },
      leg: { ankle: [0.14, -0.6, 0.3], toes: 10, knee: [0.3, 0.1, 1] },
    },
    r: {
      arm: {
        way: [0.55, 0.8, 0.2],
        reach: 0.9,
        fingers: [0.55, 0.8, 0.2],
        thumb: [-0.3, 0.6, 1],
        elbow: [0.2, -1, -0.4],
      },
      leg: { ankle: [0.14, -0.88, -0.35], toes: 50, knee: [0.3, 0.1, 1] },
    },
  }),
};
const hands = SIDES.flatMap(([s, sign]) => {
  const at = rest(`middle_01_${s}`),
    f = rest(`middle_03_${s}`).clone().sub(at).normalize(),
    a = rest(`index_01_${s}`)
      .clone()
      .sub(rest(`pinky_01_${s}`)),
    n = f.clone().cross(a).multiplyScalar(sign).normalize();
  return [at, f, n].map((p) => p.toArray().map((x) => +x.toFixed(4)));
});
const short = (list: readonly number[]): number[] => list.map((x) => +x.toFixed(4));
writeFileSync(
  `${folk}/me-stances-3.json`,
  JSON.stringify({
    bones: kept,
    parents,
    rest: ids.map((b) => short(body.rest[b].toArray())),
    hands,
    stances: Object.fromEntries(
      Object.entries(all).map(([n, { hips, turns, fists }]) => [n, { hips: short(hips), turns: short(turns), fists }]),
    ),
  }),
);
console.log(
  ...Object.entries(all).map(([n, { bend }]) => `${n} ${Math.round(bend.knee / RAD)}/${Math.round(bend.elbow / RAD)}`),
);
