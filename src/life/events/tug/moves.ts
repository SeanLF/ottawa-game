import { MathUtils } from "three";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import { bake } from "../../people/bakes.ts";
import { bodyOf, half, keptOf } from "../../people/body.ts";
import { type Body, cell, rig } from "../../people/pose.ts";
import { facing } from "../../people/stance.ts";
import { HIS } from "./hauls.ts";
import { PULLS } from "./lesson.ts";
import { TUG } from "./match.ts";

const [folk, out] = process.argv.slice(2),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  tip = (deg: number) => new Quaternion().setFromAxisAngle(v(1, 0, 0), (deg * Math.PI) / 180);
const puller = (body: Body) => {
  const { of, arm, leg, start, grip } = rig(body),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    long = leg("l")[0] + leg("l")[1];
  return (act: keyof typeof PULLS.acts, k: number) => {
    const now = start(),
      { frames } = PULLS.acts[act],
      a = (k / frames) * Math.PI * 2,
      at = act.endsWith("l") ? 1 : -1,
      hard = act.includes("pull"),
      heave = hard ? 0.5 - 0.5 * Math.cos(a) : 0,
      lean = hard ? MathUtils.lerp(-24, -38, heave) : -5 + Math.sin(a),
      low = facing([0, lean * 0.7, 0]),
      top = facing([at * 6, lean, 0]);
    now.trunk(
      v(
        0,
        long * (hard ? MathUtils.lerp(0.93, 0.84, heave) : 1.02) + 0.02,
        hard ? MathUtils.lerp(-0.2, -0.36, heave) * size : -0.03,
      ),
      low,
      (share) => low.clone().slerp(top, share),
    );
    now.head(facing([0, hard ? MathUtils.lerp(-14, -24, heave) : 2, 0]));
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ] as const) {
      const near = sign === at,
        shoulder = now.at[of(`upperarm_${s}`)],
        spot = v(
          at * TUG.aside,
          TUG.high,
          shoulder.z +
            size *
              (hard
                ? near
                  ? MathUtils.lerp(0.26, 0.16, heave)
                  : MathUtils.lerp(0.46, 0.38, heave)
                : near
                  ? 0.12
                  : 0.34),
        ),
        f = v(near ? -sign * 0.55 : -sign * 0.2, -0.8, 0.1).normalize(),
        { hold, wrist } = grip(s, sign, spot, f, v(0, 0.1, 1));
      const gap = wrist.clone().sub(shoulder);
      now.hand(
        s,
        sign,
        hold,
        gap.length() > reach * 0.985 ? shoulder.clone().add(gap.setLength(reach * 0.985)) : wrist,
        v(sign * 0.7, -0.5, -0.5),
      );
      const ahead = s === "l",
        z = hard ? (ahead ? 0.42 : 0.08) : ahead ? 0.16 : -0.14;
      now.step(s, v(sign * 0.12, hard ? 0.1 : 0.085, z * size), tip(hard ? -14 : 0), v(sign * 0.2, 0.3, 1));
    }
    return now.pose;
  };
};
if (!existsSync(`${out}/${HIS}.json`)) {
  const body: Body = bodyOf("Male_Adult_08"),
    names: string[] = keptOf(body.names),
    kept: number[] = names.map((n) => body.names.indexOf(n)),
    pose = puller(body),
    acts: Record<string, number[]> = {},
    rows: number[][] = [];
  for (const act of ["hold", "pull"] as const) {
    const { frames, fps } = PULLS.acts[`tug-${act}-l`];
    acts[act] = [rows.length, frames, fps, 0];
    for (let k = 0; k < frames; k += 1) {
      const p = pose(`tug-${act}-l`, k);
      rows.push(kept.flatMap((q) => cell(body, p, q).map(half)));
    }
  }
  writeFileSync(`${out}/${HIS}.bones`, Uint16Array.from(rows.flat()));
  writeFileSync(
    `${out}/${HIS}.json`,
    JSON.stringify({
      bones: names,
      frames: rows.length,
      acts,
      hands: JSON.parse(readFileSync(`${folk}/me-stances-1.json`, "utf8")).hands,
    }),
  );
  console.log(HIS, rows.length, "rows");
}
if (!existsSync(`${out}/${PULLS.lesson}.json`))
  bake(
    PULLS.lesson,
    Object.fromEntries(Object.entries(PULLS.acts).map(([act, one]) => [act, { ...one, speed: 0 }])) as Record<
      keyof typeof PULLS.acts,
      (typeof PULLS.acts)[keyof typeof PULLS.acts] & { speed: number }
    >,
    (body) => ({ pose: puller(body) }),
    folk,
    out,
  );
