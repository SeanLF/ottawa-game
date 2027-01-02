import { existsSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "../../life/people/body.ts";
import { LITTLE, little } from "../../life/people/little.ts";
import { MINE } from "../../life/people/player-model.ts";
import { TINY, tiny } from "../../life/people/tiny.ts";

const isTiny = (name: string): name is keyof typeof TINY => name in TINY,
  isLittle = (name: string): name is keyof typeof LITTLE => name in LITTLE;
const [out, small] = process.argv.slice(2),
  NAME = small ? "me-tiny-1" : "me-little-1";
for (const file of [`${NAME}.json`, `${NAME}.bones`])
  if (existsSync(`${out}/${file}`))
    throw new Error(`${file} is there already and the page may read it: choose a new name here and in small-body.ts`);
const body = bodyOf(MINE.person),
  of = (name: string) => body.names.indexOf(name),
  kept: number[] = keptOf(body.names).map(of),
  names = kept.map((b) => body.names[b]),
  above = kept.map((b) => {
    let up = body.parents[b];
    while (up >= 0 && !kept.includes(up)) up = body.parents[up];
    return kept.indexOf(up);
  });
const rows: number[][] = [],
  act: Record<string, number[]> = {},
  round = (list: number[]) => list.map((q) => +q.toFixed(5));
if (small) {
  const { pose } = tiny(body);
  for (const [name, { frames, fps, speed }] of Object.entries(TINY)) {
    if (!isTiny(name)) throw new Error("no act");
    act[name] = [rows.length, frames, fps, speed];
    for (let k = 0; k < frames; k += 1) {
      const { turn, at } = pose(name, k);
      rows.push([...kept.flatMap((b) => turn[b].clone().normalize().toArray()), ...at[of("pelvis")].toArray()]);
    }
  }
} else {
  const { pose } = little(body);
  for (const [name, { frames, fps, speed }] of Object.entries(LITTLE)) {
    if (!isLittle(name)) throw new Error("no act");
    act[name] = [rows.length, frames, fps, speed];
    for (let k = 0; k < frames; k += 1) {
      const { turn, at } = pose(name, k);
      rows.push([...kept.flatMap((b) => turn[b].clone().normalize().toArray()), ...at[of("pelvis")].toArray()]);
    }
  }
}
const cells = rows.flat();
if (cells.some((q) => !Number.isFinite(q))) throw new Error("a number is missing");
const acts = (wait: string, go: string) => ({
    wait: act[wait],
    go: act[go],
    slide: act[wait],
    lies: act[wait],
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
    touches: [...balls, [kept.indexOf(of("pelvis")), 0, 0, 0, 0.12]],
    ...(small
      ? {
          walks: acts("stand", "waddle"),
          runs: acts("stand", "run"),
          led: acts("led-stand", "led"),
          holds: acts("holds", "carries"),
          giggles: acts("giggle", "giggle"),
          ah: acts("ah", "ah"),
          choo: acts("choo", "choo"),
        }
      : { sits: acts("sits", "sits"), led: acts("led-stand", "led") }),
  }),
);
console.log(rows.length, "rows,", cells.length * 2, "bytes");
