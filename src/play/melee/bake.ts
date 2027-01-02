import { MathUtils } from "three";
import { existsSync, writeFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import { bodyOf, half, keptOf } from "../../life/people/body.ts";
import { MINE } from "../../life/people/mine.ts";
import { cell, type Pose } from "../../life/people/pose.ts";
import { ACTS, player } from "../../life/people/swings.ts";

const [out] = process.argv.slice(2),
  NAME = "me-swings-2",
  body = bodyOf(MINE.person),
  kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
  hips = body.names.indexOf("pelvis"),
  round = (list: number[]): number[] => list.map((q) => +q.toFixed(4));
if (existsSync(`${out}/${NAME}.json`))
  throw new Error(
    `${NAME} is there already and the page may read it: choose a new name here and in src/play/melee/body.ts`,
  );
const legs = new Set(["pelvis", "thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r"]),
  upper = kept.flatMap((b, k) => (legs.has(body.names[b]) ? [] : [k])),
  own = player(body),
  acts: Record<string, [number, number, number]> = {},
  rows = [],
  mounts = [];
const matrix = (c: number[]): Matrix4 =>
    new Matrix4().set(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], 0, 0, 0, 1),
  flat = ({ elements: e }: Matrix4): number[] => [
    e[0],
    e[4],
    e[8],
    e[12],
    e[1],
    e[5],
    e[9],
    e[13],
    e[2],
    e[6],
    e[10],
    e[14],
  ];
const rowOf = ({ pose }: { pose: Pose }): number[][] => {
  const from = pose.at[hips];
  return upper.map((k) =>
    cell(body, pose, kept[k]).map((v, q) => (q % 4 === 3 ? v - from.getComponent((q - 3) / 4) : v)),
  );
};
const names = upper.map((k) => body.names[kept[k]]),
  spine = names.indexOf("spine_05"),
  left = names.flatMap((n, k) => (/^(clavicle|upperarm|lowerarm|hand)_l$/.test(n) ? [k] : [])),
  hangs = rowOf(own.pose("raise", 0)),
  loose = matrix(hangs[spine]).invert(),
  hung = left.map((k) => loose.clone().multiply(matrix(hangs[k])));
const freed = (row: number[][], share: number): number[][] => {
  const chest = matrix(row[spine]);
  return row.map((c, k) => {
    const n = left.indexOf(k);
    if (n < 0) return c;
    const down = flat(chest.clone().multiply(hung[n]));
    return c.map((v, q) => v * share + down[q] * (1 - share));
  });
};
const SHARE: Record<string, (f: number, n: number) => number> = {
  ready: () => 0,
  forehand: (f: number, n: number): number =>
    Math.min(MathUtils.smoothstep((f - 3) / 7, 0, 1), MathUtils.smoothstep((n - 9 - f) / 9, 0, 1)),
  backhand: (f: number, n: number): number =>
    Math.min(MathUtils.smoothstep((f - 1) / 6, 0, 1), MathUtils.smoothstep((n - 9 - f) / 8, 0, 1)),
};
for (const [hands, tail] of [
  ["both", ""],
  ["one", "-one"],
] as const)
  for (const name of ["ready", "forehand", "backhand"] as const) {
    const { frames, fps } = ACTS[name];
    acts[`${name}${tail}`] = [mounts.length, frames, +fps.toFixed(3)];
    for (let f = 0; f < frames; f += 1) {
      const now = own.pose(name, f),
        from = now.pose.at[hips],
        row = rowOf(now),
        { racket } = now;
      rows.push(...(hands === "one" ? freed(row, SHARE[name](f, frames)) : row).flat());
      mounts.push(round([racket[0] - from.x, racket[1] - from.y, racket[2] - from.z, ...racket.slice(3)]));
    }
  }
const rest = (name: string): Vector3 => body.rest[body.names.indexOf(name)],
  eye = rest("eye_l").clone().add(rest("eye_r")).multiplyScalar(0.5);
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(rows.map(half)));
writeFileSync(
  `${out}/${NAME}.json`,
  JSON.stringify({
    bones: kept.map((b) => body.names[b]),
    upper,
    hips: round(rest("pelvis").toArray()),
    eye: round(eye.toArray()),
    acts,
    hands: ["l", "r"].flatMap((s) => {
      const at = rest(`middle_01_${s}`),
        f = rest(`middle_03_${s}`).clone().sub(at).normalize(),
        a = rest(`index_01_${s}`)
          .clone()
          .sub(rest(`pinky_01_${s}`)),
        n = f
          .clone()
          .cross(a)
          .multiplyScalar(s === "l" ? 1 : -1)
          .normalize();
      return [at, f, n].map((p) => round(p.toArray()));
    }),
    meets: { forehand: own.contact("forehand").frame, backhand: own.contact("backhand").frame },
    mounts,
  }),
);
console.log(
  upper.length,
  "bones",
  mounts.length,
  "rows",
  rows.length * 2,
  "bytes",
  new Vector3(...mounts[0]).toArray(),
  eye.toArray(),
);
