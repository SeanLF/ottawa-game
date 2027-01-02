import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import frame from "../../../life/people/bake-bikes.json" with { type: "json" };
import { bodyOf } from "../../../life/people/body.ts";
import { MOVES, type Move, mover } from "../../../life/people/moves.ts";

type Pose = ReturnType<ReturnType<typeof mover>["pose"]>;

const [folk, out = folk] = process.argv.slice(2),
  NAME = "shod-2",
  sorts: Record<string, Record<string, number[][][]>> = {};
if (existsSync(`${out}/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in footwear.ts`);
for (const { id } of JSON.parse(readFileSync(`${folk}/index.json`, "utf8"))) {
  const sort = id.replace(/_\d+$/, "");
  if (sorts[sort]) continue;
  const body = bodyOf(id),
    { pose, of } = mover(body),
    rest = (n: string) => body.rest[of(n)];
  const foot = ({ at, turn }: Pose, s: string) => {
    const q = of(`foot_${s}`),
      toe = rest(`ball_${s}`)
        .clone()
        .sub(rest(`foot_${s}`)),
      way = turn[q].clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(toe.x, toe.z))),
      sole = at[q].clone().add(new Vector3(0, -rest(`foot_${s}`).y - 2 * frame.sole, 0).applyQuaternion(turn[q]));
    return [...sole.toArray(), ...way.toArray()].map((v) => +v.toFixed(4));
  };
  const head = ({ at, turn }: Pose) => {
    const q = of("head");
    return [...at[q].toArray(), ...turn[q].toArray()].map((v) => +v.toFixed(4));
  };
  const names: Move[] = ["skate", "skate-calm"];
  sorts[sort] = Object.fromEntries(
    names.map((name) => [
      name,
      Array.from({ length: MOVES[name].frames }, (_, k) => {
        const p = pose(name, k);
        return [...["l", "r"].map((s) => foot(p, s)), head(p)];
      }),
    ]),
  );
}
writeFileSync(`${out}/${NAME}.json`, JSON.stringify(sorts));
for (const [sort, acts] of Object.entries(sorts))
  console.log(
    sort,
    acts.skate[0].map((f) => f.slice(0, 3)),
    acts.skate[9].map((f) => f.slice(0, 3)),
    Math.min(...acts.skate.map((r) => Math.min(r[0][1], r[1][1]))),
    Math.min(...acts["skate-calm"].map((r) => Math.min(r[0][1], r[1][1]))),
  );
