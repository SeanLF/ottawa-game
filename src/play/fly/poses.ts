import { MathUtils } from "three";
import { existsSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import { bodyOf, half, keptOf } from "../../life/people/body.ts";
import { cell, type Pose, rig } from "../../life/people/pose.ts";
import { STICK } from "./stick.ts";

const [folk] = process.argv.slice(2),
  TAKE = 1,
  NAME = `me-fly-${TAKE}`,
  body = bodyOf("Male_Adult_08"),
  { arm, start, grip } = rig(body),
  kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
  RAD = Math.PI / 180;
if (existsSync(`${folk}/${NAME}.bones`) && !process.argv.includes("--again"))
  throw new Error(`${NAME} is there already and the page may read it: choose a new number here and in the page`);
const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z),
  pitch = (deg: number): Quaternion => new Quaternion().setFromAxisAngle(v(1, 0, 0), deg * RAD),
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const;
const reached = (
  now: ReturnType<ReturnType<typeof rig>["start"]>,
  s: string,
  sign: number,
  { hold, wrist }: ReturnType<ReturnType<typeof rig>["grip"]>,
  pole: Vector3,
): void => {
  const from = now.at[body.names.indexOf(`upperarm_${s}`)],
    way = wrist.clone().sub(from),
    most = (arm(s)[0] + arm(s)[1]) * 0.985;
  now.hand(s, sign, hold, way.length() > most ? from.clone().add(way.setLength(most)) : wrist, pole);
};
const astride = (t: number): Pose => {
  const now = start(),
    lean = MathUtils.lerp(24, 52, t);
  now.trunk(v(0, STICK + 0.1, -0.05), pitch(lean * 0.6), (share) => pitch(lean * (0.6 + 0.4 * share)));
  now.head(pitch(MathUtils.lerp(4, 8, t)));
  for (const [s, sign] of SIDES) {
    reached(
      now,
      s,
      sign,
      grip(
        s,
        sign,
        v(sign * 0.012, STICK + 0.02, sign > 0 ? 0.5 : 0.39),
        v(-sign * 0.85, -0.55, 0.25).normalize(),
        v(0, 0.1, 1),
      ),
      v(sign * 0.9, -0.5, -0.3),
    );
    now.step(
      s,
      v(sign * 0.1, MathUtils.lerp(0.46, 0.56, t), MathUtils.lerp(-0.36, -0.52, t)),
      pitch(MathUtils.lerp(46, 70, t)),
      v(sign * 0.35, 0.1, 1),
    );
  }
  return now.pose;
};
const acts = { broom: Array.from({ length: 5 }, (_, k) => astride(k / 4)) },
  all = Object.values(acts).flat(),
  rows: Record<string, [number, number, number, number]> = {};
let first = 0;
for (const [name, list] of Object.entries(acts)) {
  rows[name] = [first, list.length, 0, 0];
  first += list.length;
}
const cells = Uint16Array.from(all.flatMap((p) => kept.flatMap((k) => cell(body, p, k).map(half))));
writeFileSync(`${folk}/${NAME}.bones`, cells);
writeFileSync(
  `${folk}/${NAME}.json`,
  JSON.stringify({ id: "me", poses: NAME, bones: kept.length, frames: all.length, acts: rows }),
);
console.log(
  NAME,
  all.length,
  "poses",
  cells.byteLength,
  "bytes, sharpest knee and elbow",
  ...Object.entries(acts).map(
    ([n, l]) =>
      `${n} ${l.map(({ bend }) => `${Math.round(bend.knee / RAD)}/${Math.round(bend.elbow / RAD)}`).join(" ")}`,
  ),
);
