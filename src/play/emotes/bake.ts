import { existsSync, writeFileSync } from "node:fs";
import type { Quaternion, Vector3 } from "three";
import { bake } from "../../life/people/bakes.ts";
import { bodyOf, half, keptOf } from "../../life/people/body.ts";
import { MINE } from "../../life/people/player-model.ts";
import type { Pose } from "../../life/people/pose.ts";
import { library } from "../games/zombies/motion-capture.ts";
import { onto } from "../games/zombies/pose-retargeting.ts";
import { MADE, type Made, poser, REPLIES } from "./emote-poses.ts";
import { type Move, type Row, rows as table } from "./emote-table.ts";

const [folk, from, out] = process.argv.slice(2),
  NAME = "me-emotes-1",
  FPS = 30,
  OWN = ["wave", "thumb", "finger", "fingers"];
for (const file of [`${NAME}.json`, `${NAME}.bones`])
  if (existsSync(`${out}/${file}`))
    throw new Error(`${file} is there already and the page may read it: choose a new name here and in index.ts`);
const body = bodyOf(MINE.person),
  of = (name: string): number => body.names.indexOf(name),
  rest = (name: string): Vector3 => body.rest[of(name)],
  kept = keptOf(body.names).map((n) => of(n)),
  names = kept.map((b) => body.names[b]),
  above = kept.map((b) => {
    let up = body.parents[b];
    while (up >= 0 && !kept.includes(up)) up = body.parents[up];
    return kept.indexOf(up);
  });
const read = library(from),
  put = onto(body),
  { pose, way } = poser(body),
  rows: { turns: Quaternion[]; hips: Vector3 }[] = [],
  acts: Record<string, [number, number]> = {},
  round = (list: number[]): number[] => list.map((q) => +q.toFixed(4));
const add = (name: string, list: Pick<Pose, "at" | "turn">[]): void => {
  acts[name] = [rows.length, list.length];
  rows.push(
    ...list.map(({ at, turn }) => ({
      turns: kept.map((b) => turn[b].clone().normalize()),
      hips: at[of("pelvis")].clone(),
    })),
  );
};
for (const [id, { take }] of Object.entries(table) as [Move, Row][]) {
  if (!take) {
    const made = id as Made;
    for (const own of OWN.includes(id) ? [false, true] : [false])
      add(
        own ? `${id}-own` : id,
        Array.from({ length: MADE[made] }, (_, k) => pose(made, k, own)),
      );
    continue;
  }
  const own = await read(take.name),
    list = Array.from({ length: take.last - take.first + 1 }, (_, k) => own.at(take.first + k)),
    stands = list[0].foot_l.p.clone().add(list[0].foot_r.p).multiplyScalar(0.5).setY(0);
  add(
    id,
    list.map((p) => put(p, own, stands)),
  );
}
const cells = rows.flatMap((p) => [...p.turns.flatMap((q) => q.toArray()), ...p.hips.toArray()]);
if (cells.some((q) => !Number.isFinite(q))) throw new Error("a number is missing");
const thumbs = ["l", "r"].flatMap((s) => {
  const at = rest(`thumb_01_${s}`),
    w = rest(`thumb_03_${s}`).clone().sub(at).normalize(),
    side = rest(`index_01_${s}`)
      .clone()
      .sub(rest(`pinky_01_${s}`))
      .normalize();
  return [at, w, w.clone().cross(side).normalize()];
});
const hands = ["l", "r"].flatMap((s) => {
  const at = rest(`middle_01_${s}`),
    f = rest(`middle_03_${s}`).clone().sub(at).normalize(),
    across = rest(`index_01_${s}`)
      .clone()
      .sub(rest(`pinky_01_${s}`));
  return [
    at,
    f,
    f
      .clone()
      .cross(across)
      .multiplyScalar(s === "l" ? 1 : -1)
      .normalize(),
  ];
});
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(
  `${out}/${NAME}.json`,
  JSON.stringify({
    fps: FPS,
    wide: cells.length / rows.length,
    acts,
    bones: names,
    above,
    rest: kept.flatMap((b) => round(body.rest[b].toArray())),
    way: round(way),
    hands: hands.map((p) => round(p.toArray())),
    thumbs: thumbs.map((p) => round(p.toArray())),
  }),
);
console.log(rows.length, "rows,", cells.length * 2, "bytes, the cartwheel goes", (way.at(-1) ?? 0).toFixed(2), "m");
bake("manners-1", REPLIES, (one) => ({ pose: poser(one).reply }), folk, out);
