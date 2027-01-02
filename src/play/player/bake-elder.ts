import { existsSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "../../life/people/body.ts";
import { elder, STROLLS } from "../../life/people/elder.ts";
import { MINE } from "../../life/people/player-model.ts";

const isStroll = (name: string): name is keyof typeof STROLLS => name in STROLLS;
const [out] = process.argv.slice(2),
  NAME = "me-elder-1";
for (const file of [`${NAME}.json`, `${NAME}.bones`])
  if (existsSync(`${out}/${file}`))
    throw new Error(`${file} is there already and the page may read it: choose a new name here and in player-body.ts`);
const body = bodyOf(MINE.person),
  of = (name: string) => body.names.indexOf(name),
  kept: number[] = keptOf(body.names).map(of),
  names = kept.map((b) => body.names[b]),
  above = kept.map((b) => {
    let up = body.parents[b];
    while (up >= 0 && !kept.includes(up)) up = body.parents[up];
    return kept.indexOf(up);
  });
const { pose } = elder(body),
  rows: number[][] = [],
  act: Record<string, number[]> = {},
  round = (list: number[]) => list.map((q) => +q.toFixed(5));
for (const [name, { frames, fps, speed }] of Object.entries(STROLLS)) {
  if (!isStroll(name)) throw new Error("no walk");
  act[name] = [rows.length, frames, fps, speed];
  for (let k = 0; k < frames; k += 1) {
    const { turn, at } = pose(name, k);
    rows.push([...kept.flatMap((b) => turn[b].clone().normalize().toArray()), ...at[of("pelvis")].toArray()]);
  }
}
const cells = rows.flat();
if (cells.some((q) => !Number.isFinite(q))) throw new Error("a number is missing");
const acts = (go: string) => ({
    wait: act[`${go}-stand`],
    go: act[go],
    slide: act[`${go}-stand`],
    lies: act[`${go}-stand`],
    creeps: act[go],
  }),
  balls = ["l", "r"].map((s) => {
    const at = body.rest[of(`ball_${s}`)],
      foot = body.rest[of(`foot_${s}`)];
    return [kept.indexOf(of(`foot_${s}`)), ...round(at.clone().sub(foot).toArray()), +at.y.toFixed(5)];
  });
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(
  `${out}/${NAME}.json`,
  JSON.stringify({
    wide: rows[0].length,
    bones: names,
    above,
    rest: round(kept.flatMap((b) => body.rest[b].toArray())),
    touches: balls,
    plain: acts("strolls"),
    cane: acts("canes"),
  }),
);
console.log(rows.length, "rows,", cells.length * 2, "bytes");
